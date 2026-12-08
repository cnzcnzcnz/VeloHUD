'use strict';

function parseFIT(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  if (view.byteLength < 14) throw new Error('File too small to be a valid FIT file.');
  const headerSize = view.getUint8(0);
  const dataSize   = view.getUint32(4, true);
  const sig = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (sig !== '.FIT') throw new Error('Invalid FIT signature.');

  let offset = headerSize;
  const endOffset = Math.min(view.byteLength - 2, headerSize + dataSize);
  const localDefs = {};
  const records   = [];
  const FIT_EPOCH_OFFSET_SEC = 631065600;
  const SEMICIRCLE_TO_DEG   = 180 / Math.pow(2, 31);

  function readFieldValue(off, size, baseType, littleEndian) {
    const typeNum = baseType & 0x1F;
    if (off + size > view.byteLength) return null;
    try {
      switch (typeNum) {
        case 0: case 2: case 10: case 13: { const v = view.getUint8(off);              return v === 0xFF         ? null : v; }
        case 1:                           { const v = view.getInt8(off);               return v === 0x7F         ? null : v; }
        case 3:                           { const v = view.getInt16(off, littleEndian); return v === 0x7FFF      ? null : v; }
        case 4: case 11:                  { const v = view.getUint16(off, littleEndian);return v === 0xFFFF      ? null : v; }
        case 5:                           { const v = view.getInt32(off, littleEndian); return v === 0x7FFFFFFF  ? null : v; }
        case 6: case 12:                  { const v = view.getUint32(off, littleEndian);return v === 0xFFFFFFFF  ? null : v; }
        case 8: return view.getFloat32(off, littleEndian);
        case 9: return view.getFloat64(off, littleEndian);
        default: return null;
      }
    } catch { return null; }
  }

  while (offset < endOffset) {
    const recordHeader = view.getUint8(offset++);
    if ((recordHeader & 0x80) !== 0) {
      const localMsgType = (recordHeader >> 5) & 0x03;
      const def = localDefs[localMsgType];
      if (!def) break;
      offset += def.totalSize;
      continue;
    }

    const isDefinition = (recordHeader & 0x40) !== 0;
    const hasDevFields  = (recordHeader & 0x20) !== 0;
    const localMsgType  =  recordHeader & 0x0F;

    if (isDefinition) {
      offset++;
      const arch         = view.getUint8(offset++);
      const littleEndian = arch === 0;
      const globalMsgNum = view.getUint16(offset, littleEndian);
      offset += 2;
      const numFields = view.getUint8(offset++);
      const fields = [];
      let totalSize = 0;

      for (let i = 0; i < numFields; i++) {
        const fieldDefNum = view.getUint8(offset++);
        const size        = view.getUint8(offset++);
        const baseType    = view.getUint8(offset++);
        fields.push({ fieldDefNum, size, baseType });
        totalSize += size;
      }
      if (hasDevFields && offset < endOffset) {
        const numDevFields = view.getUint8(offset++);
        for (let i = 0; i < numDevFields; i++) {
          offset++;
          const devSize = view.getUint8(offset++);
          offset++;
          totalSize += devSize;
        }
      }
      localDefs[localMsgType] = { globalMsgNum, littleEndian, fields, totalSize };
    } else {
      const def = localDefs[localMsgType];
      if (!def) break;
      if (def.globalMsgNum === 20) {
        let fieldOff = offset;
        const raw = {};
        for (const f of def.fields) {
          const val = readFieldValue(fieldOff, f.size, f.baseType, def.littleEndian);
          if (val !== null) raw[f.fieldDefNum] = val;
          fieldOff += f.size;
        }
        if (raw[253] !== undefined) {
          const epochMs = (raw[253] + FIT_EPOCH_OFFSET_SEC) * 1000;
          const lat    = raw[0]  !== undefined ? raw[0]  * SEMICIRCLE_TO_DEG : null;
          const lon    = raw[1]  !== undefined ? raw[1]  * SEMICIRCLE_TO_DEG : null;
          const altRaw = raw[78] !== undefined ? raw[78] : raw[2];
          const alt    = altRaw  !== undefined ? (altRaw / 5) - 500 : 0;
          const spdRaw = raw[73] !== undefined ? raw[73] : raw[6];
          const speed  = spdRaw  !== undefined ? spdRaw / 1000 : 0;
          const hr     = raw[3]  !== undefined ? raw[3]  : null;
          const cad    = raw[4]  !== undefined ? raw[4]  : null;
          const power  = raw[7]  !== undefined ? raw[7]  : null;
          const dist   = raw[5]  !== undefined ? raw[5] / 100 : null;
          records.push({ t: epochMs, lat, lon, alt, speed: Math.max(0, speed), hr, cad, power, dist, grade: 0 });
        }
      }
      offset += def.totalSize;
    }
  }

  if (!records.length) throw new Error('No telemetry records found in FIT file.');
  return postProcessTelemetry(records);
}

function parseGPX(xmlString) {
  const parser = new DOMParser();
  const doc    = parser.parseFromString(xmlString, 'application/xml');
  const trkpts = Array.from(doc.querySelectorAll('trkpt'));
  if (!trkpts.length) throw new Error('No <trkpt> coordinates found in GPX file.');

  const records = [];
  for (let i = 0; i < trkpts.length; i++) {
    const pt      = trkpts[i];
    const lat     = parseFloat(pt.getAttribute('lat'));
    const lon     = parseFloat(pt.getAttribute('lon'));
    const eleNode  = pt.querySelector('ele');
    const timeNode = pt.querySelector('time');
    if (!timeNode) continue;

    const t   = Date.parse(timeNode.textContent.trim());
    const alt = eleNode ? parseFloat(eleNode.textContent) : 0;
    let hr = null, cad = null, power = null, speed = null;

    pt.querySelectorAll('*').forEach(el => {
      const tag = el.localName.toLowerCase();
      const val = parseFloat(el.textContent);
      if (isNaN(val)) return;
      if (tag === 'hr' || tag === 'heartrate')       hr    = Math.round(val);
      else if (tag === 'cad' || tag === 'cadence')   cad   = Math.round(val);
      else if (tag === 'power' || tag === 'watts')   power = Math.round(val);
      else if (tag === 'speed')                       speed = val;
    });

    records.push({ t, lat, lon, alt, speed, hr, cad, power, dist: null, grade: 0 });
  }

  for (let i = 0; i < records.length; i++) {
    if (records[i].speed === null) {
      if (i === 0) records[i].speed = 0;
      else {
        const dt = (records[i].t - records[i-1].t) / 1000;
        const d  = haversineMeters(records[i-1].lat, records[i-1].lon, records[i].lat, records[i].lon);
        records[i].speed = dt > 0 ? Math.min(35, d / dt) : records[i-1].speed;
      }
    }
  }
  return postProcessTelemetry(records);
}

function postProcessTelemetry(records) {
  records.sort((a, b) => a.t - b.t);
  let cumDist = 0;
  for (let i = 0; i < records.length; i++) {
    if (records[i].dist === null || records[i].dist === undefined) {
      if (i > 0 && records[i].lat !== null && records[i-1].lat !== null) {
        cumDist += haversineMeters(records[i-1].lat, records[i-1].lon, records[i].lat, records[i].lon);
      }
      records[i].dist = cumDist;
    }
  }

  for (let i = 0; i < records.length; i++) {
    let j = i;
    while (j > 0 && (records[i].dist - records[j].dist) < 25) j--;
    const dDist = records[i].dist - records[j].dist;
    const dAlt  = records[i].alt  - records[j].alt;
    if (dDist > 8) {
      records[i].grade = Math.max(-35, Math.min(35, (dAlt / dDist) * 100));
    } else {
      records[i].grade = i > 0 ? records[i-1].grade * 0.85 : 0;
    }
  }

  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity, hasGPS = false;
  for (const r of records) {
    if (r.lat !== null && r.lon !== null && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180) {
      hasGPS = true;
      if (r.lat < minLat) minLat = r.lat;
      if (r.lat > maxLat) maxLat = r.lat;
      if (r.lon < minLon) minLon = r.lon;
      if (r.lon > maxLon) maxLon = r.lon;
    }
  }

  state.telemetryRecords = records;
  state.rideStartMs  = records[0].t;
  state.rideEndMs    = records[records.length - 1].t;
  state.hasPower     = records.some(r => r.power !== null && r.power > 0);
  state.hasHR        = records.some(r => r.hr    !== null && r.hr    > 0);
  state.hasCadence   = records.some(r => r.cad   !== null && r.cad   > 0);
  state.gpsBounds    = hasGPS ? { minLat, maxLat, minLon, maxLon } : null;

  drawRideSparkline();
  return records;
}

function getTelemetryAtEpoch(targetMs) {
  const recs = state.telemetryRecords;
  if (!recs.length) return null;
  if (targetMs <= recs[0].t) return recs[0];
  if (targetMs >= recs[recs.length - 1].t) return recs[recs.length - 1];

  let lo = 0, hi = recs.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (recs[mid].t === targetMs) return recs[mid];
    if (recs[mid].t < targetMs) lo = mid + 1;
    else hi = mid - 1;
  }
  const a = recs[hi], b = recs[lo];
  const span  = b.t - a.t;
  const ratio = span > 0 ? (targetMs - a.t) / span : 0;
  const lerp  = (v1, v2) => (v1 !== null && v2 !== null) ? v1 + (v2 - v1) * ratio : (v1 ?? v2);

  return {
    t:     targetMs,
    lat:   lerp(a.lat,   b.lat),
    lon:   lerp(a.lon,   b.lon),
    alt:   lerp(a.alt,   b.alt),
    speed: lerp(a.speed, b.speed),
    hr:    a.hr    !== null && b.hr    !== null ? Math.round(lerp(a.hr,    b.hr))    : (a.hr    ?? b.hr),
    cad:   a.cad   !== null && b.cad   !== null ? Math.round(lerp(a.cad,   b.cad))   : (a.cad   ?? b.cad),
    power: a.power !== null && b.power !== null ? Math.round(lerp(a.power, b.power)) : (a.power ?? b.power),
    dist:  lerp(a.dist,  b.dist),
    grade: lerp(a.grade, b.grade)
  };
}
