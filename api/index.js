const app = require('../backend/dist/index').default;

module.exports = (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const capturedPath = url.searchParams.get('__vercel_path');
  if (capturedPath !== null) {
    url.searchParams.delete('__vercel_path');
    const search = url.searchParams.toString();
    req.url = `/api/${capturedPath}${search ? `?${search}` : ''}`;
  }
  return app(req, res);
};
