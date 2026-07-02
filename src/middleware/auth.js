export function requireAuth(req, res, next) {
  if (req.session?.user) {
    return next();
  }

  const returnUrl = req.originalUrl || '/';
  const params = new URLSearchParams({ returnUrl });
  return res.redirect(`/Account/Login?${params.toString()}`);
}

export function redirectIfAuthenticated(req, res, next) {
  if (req.session?.user) {
    return res.redirect('/Dashboard');
  }

  return next();
}
