const { isDeepStrictEqual } = require("node:util");

// Encoding each JSON value as a string lets one response schema handle any
// problem, including arrays of arrays, objects, strings, booleans and null.
const sampleSchema = {
    type: "array",
    maxItems: 2,
    items: {
        type: "object",
        properties: { inputJson: { type: "string" }, expectedJson: { type: "string" } },
        required: ["inputJson", "expectedJson"],
    },
};

const sampleInstructions = `
Provide exactly two small, distinct, runnable samples for each new problem.
Use a representative first input and a valid boundary case second. Prefer different expected values.
Use the same JSON type and object keys in both. The first example should demonstrate the full input structure.
Avoid contradictory assumptions and ambiguous outputs. Specify the order of returned items and break ties in the problem.
Check both expected results by hand. Use small integers for numeric inputs.
In samples, inputJson and expectedJson are strings containing valid JSON. Encode text answers with JSON quotes.
For example, a sum problem might have {"inputJson":"[2,3]","expectedJson":"5"}.
Do not include a solution, explanation or code in the samples.`;

function checkValue(value, depth = 0) {
    if (depth > 12 || (typeof value === "number" &&
        (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))))) {
        throw new Error("Unsupported sample value");
    }
    if (value && typeof value === "object") {
        for (const item of Object.values(value)) checkValue(item, depth + 1);
    }
}

function decode(text) {
    if (typeof text !== "string" || text.length > 4096) throw new Error("Invalid sample size");
    const value = JSON.parse(text);
    checkValue(value);
    if (JSON.stringify(value).length > 4096) throw new Error("Sample exceeds editor input limit");
    return value;
}

function decodeSamples(samples) {
    if (!Array.isArray(samples) || samples.length !== 2) throw new Error("Expected two samples");
    const tests = samples.map(sample => ({ input: decode(sample.inputJson), expected: decode(sample.expectedJson) }));
    const [a, b] = tests.map(test => test.input);
    if (a === null || b === null || isDeepStrictEqual(a, b) || typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b) ||
        (a && b && typeof a === "object" && !Array.isArray(a) &&
            !isDeepStrictEqual(Object.keys(a).sort(), Object.keys(b).sort()))) {
        throw new Error("Expected distinct inputs with matching structure");
    }
    return tests;
}

module.exports = { sampleSchema, sampleInstructions, decodeSamples };
