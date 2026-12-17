import { HttpErrorResponse, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { catchError, from, switchMap, throwError } from 'rxjs';

const KEY = 'customai.token';

export function authHeaders(): Record<string, string> {
  const token = localStorage.getItem(KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function withToken(req: HttpRequest<unknown>): HttpRequest<unknown> {
  const token = localStorage.getItem(KEY);
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}

/** Attaches the API token and asks for it once when the server answers 401. */
export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) =>
  next(withToken(req)).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401) {
        const entered = window.prompt('API token (ADMIN_TOKEN):');
        if (entered) {
          localStorage.setItem(KEY, entered.trim());
          return next(withToken(req));
        }
      }
      return throwError(() => err);
    })
  );
