/**
 * GET /api/health
 * Returns the exact required contract: { "status": "ok" }
 */
export const getHealth = (_req, res) => {
  res.status(200).json({ status: 'ok' });
};
