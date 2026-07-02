import { controllerFromPath, mapViewModel } from '../utils/viewModels.js';

export function viewLocalsMiddleware(req, res, next) {
  const originalRender = res.render.bind(res);

  res.render = function renderWithLocals(view, options = {}, callback) {
    const controller = options.currentController || controllerFromPath(req.path);
    const mapped = mapViewModel(view, options);

    const locals = {
      layout: 'layout',
      title: options.title || 'Misbar',
      isAuthenticated: options.isAuthenticated ?? Boolean(req.session?.user),
      userName: req.session?.user?.username || '',
      currentController: controller,
      csrfToken: res.locals.csrfToken,
      success: options.success ?? res.locals.flash?.Success ?? null,
      error: options.error ?? res.locals.flash?.Error ?? null,
      ...mapped,
    };

    if (view === 'account/login') {
      locals.isAuthenticated = false;
    }

    return originalRender(view, locals, callback);
  };

  next();
}
