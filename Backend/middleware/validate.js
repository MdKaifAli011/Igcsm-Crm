export function validate(schema, property = "body") {
  return (req, res, next) => {
    const result = schema.safeParse(req[property]);
    if (!result.success) return next(result.error);
    if (property === "query") req.validatedQuery = result.data;
    else req[property] = result.data;
    next();
  };
}
