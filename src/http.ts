/**
 * Async-safe routing.
 *
 * Express 4 does not catch a rejected promise from an async handler. One
 * failed query in any route becomes an unhandled rejection, which on a
 * serverless runtime kills the whole function — the client sees
 * FUNCTION_INVOCATION_FAILED and the actual error is lost.
 *
 * `Router()` here behaves exactly like Express's, except every handler it is
 * given is wrapped so a rejection reaches the error middleware instead.
 */

import { Router as ExpressRouter, type Handler, type Router as RouterType } from 'express'

const VERBS = ['get', 'post', 'put', 'patch', 'delete', 'all', 'use'] as const

function wrap(fn: any): any {
  if (typeof fn !== 'function') return fn
  // Express identifies error middleware by arity; leave those untouched.
  if (fn.length >= 4) return fn

  const wrapped: Handler = (req, res, next) => {
    try {
      const out = fn(req, res, next)
      if (out && typeof out.then === 'function') out.catch(next)
    } catch (err) {
      next(err)
    }
  }
  return wrapped
}

export function Router(): RouterType {
  const router = ExpressRouter()

  for (const verb of VERBS) {
    const original = (router as any)[verb].bind(router)
    ;(router as any)[verb] = (...args: any[]) => original(...args.map(wrap))
  }

  return router
}

export { wrap as asyncSafe }
