import { problems } from "./problems.js";

// Keep these available in the setup bundle even if the API goes down.
const questions = {
  Easy: [
    {
      prompt: "Given an array of integers, return the second largest distinct value. Return null if there are fewer than two distinct values.",
      example: { input: [3, 7, 7, 4], expected: 4 },
    },
    {
      prompt: "Given a lowercase English string, return the index of its first character that occurs exactly once. Count from zero and return -1 if no character qualifies.",
      example: { input: "swiss", expected: 1 },
    },
    {
      prompt: "Given a sorted array of integers, return a new sorted array of their squares. The input may contain negative numbers. Use linear time.",
      example: { input: [-5, -1, 0, 3], expected: [0, 1, 9, 25] },
    },
    {
      prompt: "An array lists the elevation at each checkpoint on a trail in order. Return the greatest elevation gain from one checkpoint to any later checkpoint. Return zero if the trail never climbs.",
      example: { input: [7, 1, 5, 3, 6, 4], expected: 5 },
    },
    {
      prompt: "Given an array of integers, move all zeros to the end while keeping the other values in their original order. Return the resulting array.",
      example: { input: [0, 4, 0, 2], expected: [4, 2, 0, 0] },
    },
    {
      prompt: "The input is an object with a sorted integer array called nums and an integer called target. Return the first index where target could be inserted in order, counting from zero.",
      example: { input: { nums: [1, 3, 3, 6], target: 3 }, expected: 1 },
    },
    {
      prompt: "Given an array of lowercase English words, return the longest prefix shared by every word. Return an empty string for an empty array or if no prefix is shared.",
      example: { input: ["train", "track", "tram"], expected: "tra" },
    },
  ],
  Medium: [
    {
      prompt: "Given a string of lowercase English letters, return the length of the longest contiguous substring with no repeated letters. Return zero for an empty string.",
      example: { input: "abca", expected: 3 },
    },
    {
      prompt: "The input is an object with an integer array called nums and an integer called k. Return the number of nonempty contiguous subarrays whose sum is k. Values may be negative.",
      example: { input: { nums: [1, 1, 1], k: 2 }, expected: 2 },
    },
    {
      prompt: "Given an array of daily temperatures, return an array showing how many days each day must wait for a warmer temperature. Use zero if no warmer day follows.",
      example: { input: [70, 72, 71, 75], expected: [1, 2, 1, 0] },
    },
    {
      prompt: "A rectangular grid of zeros and ones represents water and land respectively. Return the number of distinct islands. Land cells connect horizontally and vertically, never diagonally.",
      example: { input: [[1, 1, 0], [0, 0, 1]], expected: 2 },
    },
    {
      prompt: "Given an unsorted array of integers, return the length of the longest run of consecutive values present in it, ignoring duplicates. Aim for linear time. Return zero for an empty array.",
      example: { input: [100, 1, 3, 2, 2], expected: 3 },
    },
    {
      prompt: "The input is an object containing a list of positive integer coin values called coins and a nonnegative integer called amount. You can reuse coins. Return the fewest coins needed to make amount exactly, or -1 if impossible.",
      example: { input: { coins: [1, 3, 4], amount: 6 }, expected: 2 },
    },
    {
      prompt: "Given a list of closed intervals [start, end], merge any that overlap, including at an endpoint. Return the merged intervals sorted by start time.",
      example: { input: [[1, 4], [4, 5], [8, 9]], expected: [[1, 5], [8, 9]] },
    },
    {
      prompt: "An array contains nonnegative integers. Each value is the maximum number of positions you can jump forward from there. Starting at index zero, return the fewest jumps to reach the last index, or -1 if unreachable. The array is nonempty.",
      example: { input: [2, 3, 1, 1, 4], expected: 2 },
    },
  ],
  Hard: [
    {
      prompt: "Given an object with lowercase strings source and target, return the shortest substring of source containing every letter in target with at least its required multiplicity. Break ties by earliest start and return an empty string if impossible.",
      example: { input: { source: "cbacaa", target: "abc" }, expected: "cba" },
    },
    {
      prompt: "An array of nonnegative integers describes a skyline of unit-width buildings. After rain, how many units of water can remain trapped between the buildings? Return the total in linear time using constant extra space.",
      example: { input: [3, 0, 2, 0, 4], expected: 7 },
    },
    {
      prompt: "The input is an object with an integer array nums and a window size k between one and the array length. Return the maximum value in each consecutive window of k elements, in order, in linear time.",
      example: { input: { nums: [1, 3, -1, 5], k: 2 }, expected: [3, 3, 5] },
    },
    {
      prompt: "Given two sorted integer arrays as a pair [a, b], return the median of their combined values. For even length use the mean of the middle pair. At least one array is nonempty. Aim for logarithmic time.",
      example: { input: [[1, 3], [2]], expected: 2 },
    },
    {
      prompt: "Given a nonempty rectangular grid of integers, return the length in cells of the longest strictly increasing path. You may start anywhere and move one cell up, down, left or right at each step.",
      example: { input: [[1, 2], [4, 3]], expected: 4 },
    },
    {
      prompt: "Given a string of lowercase English letters, return the fewest cuts needed to split it into palindromes. Each cut goes between adjacent letters. Return zero for an empty string.",
      example: { input: "aab", expected: 1 },
    },
    {
      prompt: "Given a nonempty array of integers, return the smallest positive integer that does not appear in it. Use linear time and constant extra space. You may rearrange the input.",
      example: { input: [3, 4, -1, 1], expected: 2 },
    },
    {
      prompt: "The input is an object with an integer array nums and a positive integer k. Return the length of the shortest nonempty contiguous subarray with sum at least k. Values may be negative. Return -1 if no such subarray exists.",
      example: { input: { nums: [2, -1, 2], k: 3 }, expected: 3 },
    },
    {
      prompt: "The input is an object with two strings text and pattern. In pattern, ? matches one character and * matches any sequence, including the empty sequence. All other characters are lowercase English letters. Return whether the whole text matches.",
      example: { input: { text: "cabin", pattern: "c*b?n" }, expected: true },
    },
  ],
};

// Match the exact saved prompt so drafts keep working if the bank is reordered.
const examples = new Map([
  ...Object.values(questions).flat().map(item => [item.prompt, item.example]),
  ...problems.map(problem => [problem.prompt, problem.cases[0]]),
]);

export function exampleForQuestion(question) {
  return examples.get(question);
}

export function builtInInterview({ difficulty, totalQuestions }) {
  const level = Object.hasOwn(questions, difficulty) ? difficulty : "Medium";
  const pool = [...questions[level], ...problems.filter(p => p.level === level)].map(p => p.prompt);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  // /evaluate uses a stable 24-hex ID to avoid duplicate reports on retry.
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return {
    interviewId: Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join(""),
    question: pool[0],
    builtInQuestions: pool.slice(0, totalQuestions),
  };
}

export function nextBuiltInQuestion(questions, questionNumber) {
  const nextQuestion = questions[questionNumber];
  return nextQuestion ? { type: "NEXT_QUESTION", nextQuestion } : { type: "END_INTERVIEW" };
}
