// Java requires a concrete array type, including for an empty array. Infer it
// from the other samples and keep the same signature when running custom data.
function valueType(value) {
  if (typeof value === "string") return "String";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) return "double";
    return value < -2147483648 || value > 2147483647 ? "long" : "int";
  }
  return value === null ? "Object" : "Map<String, Object>";
}

export function javaType(values) {
  const present = values.filter(value => value !== null);
  if (!present.length) return "Object";
  if (present.every(Array.isArray)) {
    const items = present.flat();
    const element = items.length ? javaType(items) : "int";
    return (element.startsWith("Map") ? "Object" : element) + "[]";
  }
  if (present.some(Array.isArray)) return "Object";
  const kinds = new Set(present.map(valueType));
  if ([...kinds].every(kind => ["int", "double", "long"].includes(kind))) {
    if (present.length !== values.length) return "Object";
    return kinds.has("double") ? "double" : kinds.has("long") ? "long" : "int";
  }
  if (kinds.has("boolean") && present.length !== values.length) return "Object";
  return kinds.size === 1 ? valueType(present[0]) : "Object";
}

export function javaStarter(param, note, inputs) {
  const type = javaType(inputs);
  const hints = [];
  if (type === "Map<String, Object>") {
    for (const key of Object.keys(inputs.find(input => input !== null)).slice(0, 6)) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,39}$/.test(key)) continue;
      const field = javaType(inputs.map(input => input?.[key] ?? null));
      hints.push('        // ' + field + ' ' + key + ' = (' + field + ') ' + param + '.get("' + key + '");');
    }
  }
  return [
    "import java.util.*;", "", "class Solution {",
    "    public static Object solve(" + type + " " + param + ") {",
    ...hints, "        // " + note, "        return null;", "    }", "}", "",
  ].join("\n");
}
