// Keep existing IDs and test sets stable for saved attempts. New versions get new IDs.
// Only "cases" are public during the assessment. Never serialize the whole bank.
function problem(title, parameter, description, samples, checks, hint) {
    const test = ([input, expected]) => ({ input, expected });
    return { title, parameter, description, cases: samples.map(test), hidden: checks.map(test), hint };
}

const bank = {
    ledger: problem("Balance the ledger", "entries",
        "Each integer is a credit or debit. Return the smallest non-negative opening balance that keeps the running balance at or above zero after every entry. The list may be empty.",
        [[[-4, 3, -2], 4], [[2, -1, 2], 0]],
        [[[], 0], [[-3, -5, 10], 8], [[0, -6, 4, -8], 10], [[9, -9], 0]],
        "Track the lowest prefix sum, including the initial zero. Its distance below zero is the amount to add."),
    records: problem("Migrate customer IDs", "ids",
        "A data export contains repeated integer IDs. Return each ID once, in the order of its last appearance. For an empty export, return an empty list.",
        [[[3, 5, 3, 4], [5, 3, 4]], [[7, 7], [7]]],
        [[[], []], [[0, -2, 0], [-2, 0]], [[8, 2, 1], [8, 2, 1]], [[1, 2, 1, 3, 2, 4, 3], [1, 2, 4, 3]]],
        "Scan from right to left with a set of seen IDs. Reverse your collected IDs at the end."),
    rooms: problem("Schedule the workshops", "slots",
        "Each pair [start, end] is a workshop in minutes, with start less than end. Return the fewest rooms needed for all workshops. A room is available the minute a workshop ends. Slots may be in any order.",
        [[[[1, 4], [2, 3], [4, 6]], 2], [[[2, 5], [5, 7]], 1]],
        [[[], 0], [[[8, 10], [1, 9], [2, 3], [8, 9]], 3], [[[2, 4], [2, 4], [2, 4]], 3], [[[4, 5], [1, 2], [2, 4]], 1]],
        "Order start and end events by time. Process ends first at a tie, then track the maximum active count."),
    outage: problem("Service interruptions", "checks",
        "A health check is 1 for online and 0 for offline. One isolated success between failures is treated as noise. Return the length of the longest contiguous window containing at most one success. Count that success in the length. Return 0 for an empty list.",
        [[[0, 0, 1, 0, 1], 4], [[1, 1], 1]],
        [[[], 0], [[0, 0, 0], 3], [[1, 0, 0, 1, 0, 0, 0], 6], [[0, 1, 1, 0], 2]],
        "Keep a sliding window. When a second success enters, move the left edge just past the first one."),
    dispatch: problem("Shipment capacity", "orders",
        "Ship positive package weights in order over at most two days. Each day takes a contiguous group of whole packages. Return the smallest daily weight capacity that works. An empty list needs zero capacity.",
        [[[4, 2, 3, 5], 8], [[7], 7]],
        [[[], 0], [[2, 2, 2], 4], [[10, 1, 1, 1], 10], [[1, 8, 2, 7, 3], 11]],
        "Try each split while updating a prefix sum. The larger side determines the capacity for that split."),
    edits: problem("Undo text edits", "edits",
        "A shared document starts empty. Each lowercase English letter appends one character. Each # deletes the last remaining character, if any. Return the final text after processing all edits in order.",
        [["ab#cd", "acd"], ["#ax##", ""]],
        [["", ""], ["abc", "abc"], ["a###b", "b"], ["zx#yb##c", "zc"]],
        "Use a stack for the current text. Pop only when a character is available."),
    query: problem("Distinct search window", "query",
        "Given a search query of lowercase English letters, return the length of its longest contiguous substring with no repeated letters. An empty query has length zero.",
        [["abcabcbb", 3], ["aaaa", 1]],
        [["", 0], ["abba", 2], ["dvdf", 3], ["tmmzuxt", 5]],
        "Remember the most recent index for each letter. Never let the start of the window move backwards."),
    batches: problem("Reconciled batches", "changes",
        "A list of signed integers records adjustments to a batch. Count the non-empty contiguous ranges whose sum is zero. Overlapping ranges count separately.",
        [[[1, -1, 0], 3], [[2, 3], 0]],
        [[[], 0], [[0, 0, 0], 6], [[3, -2, -1, 3, -3], 4], [[-2, 1, 1, -2, 2, 0], 7]],
        "Count previous occurrences of each prefix sum. Start with one occurrence of zero before any adjustments."),
    queue: problem("Next busier day", "counts",
        "Each non-negative integer is the number of tickets received that day. For each day, return how many days pass until a strictly higher count. Use 0 if no later day is busier. Return a list in the original order.",
        [[[5, 2, 5, 7], [3, 1, 1, 0]], [[3, 2], [0, 0]]],
        [[[], []], [[1], [0]], [[3, 3, 4, 4], [2, 1, 0, 0]], [[8, 3, 4, 1, 6, 9], [5, 1, 2, 1, 1, 0]]],
        "Store indices still waiting for a busier day on a stack. Resolve them as soon as a strictly higher count arrives."),
    route: problem("Cheapest route", "costs",
        "Start at the top left of a non-empty rectangular grid of non-negative tolls. Move only right or down to the bottom right. Return the minimum total toll, including the first and last cells.",
        [[[[1, 4], [2, 3]], 6], [[[5]], 5]],
        [[[[2, 0, 3, 1]], 6], [[[3], [2]], 5], [[[1, 2, 2], [1, 9, 1], [8, 2, 1]], 7], [[[0, 5, 0], [0, 0, 0]], 0]],
        "Add each toll to the cheaper path from above or the left. Initialize the top row and first column separately."),
};

// Independent practice sets, ordered so that shorter assessments retain the theme.
const sets = {
    General: ["ledger", "query", "queue", "route"],
    TCS: ["ledger", "batches", "records", "dispatch"],
    Infosys: ["records", "edits", "query", "batches"],
    Accenture: ["records", "rooms", "dispatch", "queue"],
    Cognizant: ["outage", "queue", "ledger", "batches"],
    Amazon: ["dispatch", "queue", "rooms", "route"],
    Microsoft: ["edits", "rooms", "records", "query"],
    Google: ["query", "route", "outage", "rooms"],
};

module.exports = { bank, sets };
