// Appended to the submitted Solution in Main.java. Each example gets a new
// Solution and fresh input. Ordinary System.out lines belong to that example.
class Main {
    static java.util.Map<String, Object> object(Object... pairs) {
        java.util.Map<String, Object> value = new java.util.LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) value.put((String) pairs[i], pairs[i + 1]);
        return value;
    }

    static String quote(String text) {
        StringBuilder out = new StringBuilder("\"");
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '"' || c == '\\') out.append('\\').append(c);
            else if (c < 32 || c > 126) out.append("\\u").append(Integer.toHexString(65536 + c).substring(1));
            else out.append(c);
        }
        return out.append('"').toString();
    }

    static String json(Object value, int depth) {
        if (depth > 32) throw new IllegalArgumentException("Return a less deeply nested value.");
        if (value == null || value instanceof Boolean || value instanceof Number) return String.valueOf(value);
        if (value instanceof String || value instanceof Character) return quote(value.toString());
        // Avoid reflective boxing. TeaVM may strip methods used only by reflection.
        if (value instanceof int[]) return java.util.Arrays.toString((int[]) value);
        if (value instanceof long[]) return java.util.Arrays.toString((long[]) value);
        if (value instanceof short[]) return java.util.Arrays.toString((short[]) value);
        if (value instanceof byte[]) return java.util.Arrays.toString((byte[]) value);
        if (value instanceof boolean[]) return java.util.Arrays.toString((boolean[]) value);
        if (value instanceof double[]) return java.util.Arrays.toString((double[]) value);
        if (value instanceof float[]) return java.util.Arrays.toString((float[]) value);
        if (value instanceof char[]) return quote(new String((char[]) value));
        boolean map = value instanceof java.util.Map;
        StringBuilder out = new StringBuilder(map ? "{" : "[");
        if (map) {
            for (java.util.Map.Entry<?, ?> entry : ((java.util.Map<?, ?>) value).entrySet()) {
                if (out.length() > 1) out.append(',');
                out.append(quote(String.valueOf(entry.getKey()))).append(':').append(json(entry.getValue(), depth + 1));
            }
        } else if (value instanceof Iterable) {
            for (Object item : (Iterable<?>) value) {
                if (out.length() > 1) out.append(',');
                out.append(json(item, depth + 1));
            }
        } else if (value instanceof Object[]) {
            for (Object item : (Object[]) value) {
                if (out.length() > 1) out.append(',');
                out.append(json(item, depth + 1));
            }
        } else {
            throw new IllegalArgumentException("Return a JSON value, array, list or map.");
        }
        return out.append(map ? '}' : ']').toString();
    }

    public static void main(String[] args) {
        // RUN_CASES
    }
}
