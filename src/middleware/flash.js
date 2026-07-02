export function flashMiddleware(req, res, next) {
  res.locals.flash = {
    Success: req.session.flashSuccess || null,
    Error: req.session.flashError || null,
  };

  delete req.session.flashSuccess;
  delete req.session.flashError;
  next();
}

export function setFlash(req, { success, error }) {
  if (success) {
    req.session.flashSuccess = success;
  }
  if (error) {
    req.session.flashError = error;
  }
}
