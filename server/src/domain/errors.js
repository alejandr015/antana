export class DomainError extends Error {
  constructor(message, status = 400, code = 'DOMAIN_ERROR') {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.code = code;
  }
}

export class ValidationError extends DomainError {
  constructor(message) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = 'No autenticado. Inicia sesión para continuar.') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = 'No tienes permisos suficientes para realizar esta acción.') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class NotImplementedAdapterError extends DomainError {
  constructor(provider, method) {
    super(
      `El adaptador "${provider}" aún no implementa el método "${method}".`,
      501,
      'ADAPTER_NOT_IMPLEMENTED'
    );
  }
}
