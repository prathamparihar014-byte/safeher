function sanitizeValue(val) {
  if (Array.isArray(val)) {
    return val.map(sanitizeValue);
  }
  if (val && typeof val === 'object') {
    const clean = {};
    for (const [key, value] of Object.entries(val)) {
      // Prevent NoSQL operator injection ($gt, $where, etc.) and prototype pollution
      if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = sanitizeValue(value);
    }
    return clean;
  }
  if (typeof val === 'string') {
    // Strip null bytes and obvious inline script tags
    return val.replace(/\0/g, '').replace(/<\s*\/?\s*script[^>]*>/gi, '');
  }
  return val;
}

export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  next();
}
