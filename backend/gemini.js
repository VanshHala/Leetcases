const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({ 
    model: "gemini-3.5-flash",
    generationConfig: {
        responseMimeType: "application/json",
    }
});

async function generateTestCases(problemNumber, problemDescription) {
    try {
        const prompt = `
You are an expert competitive programming test-setter, not just someone creating simple examples.

Before generating the test cases, internally analyze:
- The complete input format of the problem.
- Every parameter required by the problem.
- The constraints for EVERY parameter.
- Relationships/dependencies between parameters.
- Important edge cases.
- Cases that can break common incorrect solutions.
- Cases that cause high time or memory complexity.
- Cases that test the actual intended algorithmic difficulty.

VERY IMPORTANT: INCLUDE EVERY REQUIRED INPUT
If a problem requires multiple inputs, EVERY testcase must contain ALL required inputs.
Never generate only one parameter when the problem requires three.
The model must determine the required parameters from the problem description.
The model must NEVER omit an input parameter.

EXACTLY 8 TEST CASES
Generate exactly 8 test cases. Each test case must be valid according to the problem constraints.
The 8 cases should be intentionally different from each other.
Ensure HIGH RANDOMNESS and high variance in the numbers, strings, and structures you choose. Multiple generations for this problem should yield wildly different test cases!
Do NOT generate 8 random ordinary cases.
Do NOT generate 8 small examples.
Do NOT simply modify one number between cases.

TEST CASE CATEGORIES
Try to cover these categories across the 8 cases whenever they are applicable to the problem:
1. Minimum / Small Edge Case (e.g., minimum array length, single element, zero).
2. Boundary Value Case (e.g., values close to the minimum or maximum constraints).
3. Maximum Constraint Case (testcase close to the maximum allowed input size).
4. Large / Worst-Case Performance Case (specifically designed to stress inefficient algorithms like O(n²)).
5. Duplicate / Repetition Case (many repeated or identical values).
6. Ordering / Adversarial Case (sorted input, reverse sorted, alternating, etc.).
7. Complex / Interaction Case (cascading chain reactions, multiple simultaneous merges, overlapping intervals).
8. Random-Looking but Difficult Case (no obvious simple pattern).

MAKE TEST CASES ACTUALLY DIFFICULT
Think about how a competitive programming judge would create hidden tests. 
Ask internally: What off-by-one errors could happen? What happens at maximum constraints? Can an O(n²) solution time out? Can integer overflow occur? 

DO NOT INVENT INVALID INPUT
Every generated testcase MUST satisfy the original LeetCode constraints.
If two parameters are related (e.g. position.length == speed.length), ALWAYS maintain that relationship.
Do not generate values outside the constraints or unsupported empty inputs.

LEETCODE FORMAT IS CRITICAL
The output must be directly usable in LeetCode's custom testcase interface.
For every testcase:
- Include every required parameter.
- Put each parameter on its own line.
- Use the exact representation LeetCode expects (Arrays as arrays, Strings as strings, Integers as numbers, Matrices as nested arrays).
- Multiple parameters must appear in the correct order.
- Do not add parameter names.
- Do not add Input: or Output:.
- Do not add explanations.

OUTPUT REQUIREMENT
The Gemini response MUST be a strict JSON array containing exactly 8 strings.
Each string represents ONE complete LeetCode testcase.
If a testcase has multiple parameters, use \\n between parameters inside the string.
There must be exactly 8 strings. No additional JSON fields. No explanations outside the JSON array.

IMPORTANT FOR LARGE TEST CASES
Some test cases should genuinely be large when the problem constraints permit it.
However, NEVER generate arrays or strings larger than 100 elements/characters, even for the Maximum Constraint Case, to prevent JSON truncation.
Use a mixture of: small edge cases, medium complex cases, large cases (capped at 100 items), and worst-case cases.

Problem Number: ${problemNumber}
Problem Description: ${problemDescription}
`;
        
        console.log(`Asking Gemini to generate 8 high-quality testcases for Problem #${problemNumber}...`);
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        
        console.log("=== RAW GEMINI OUTPUT ===");
        console.log(responseText);
        console.log("=========================");
        
        // --- ROBUST JSON CLEANER ---
        let cleanedText = responseText.trim();
        // Remove markdown formatting if present
        cleanedText = cleanedText.replace(/^```(json)?\s*/i, "");
        cleanedText = cleanedText.replace(/\s*```$/i, "");

        let testcases = null;
        try {
            // Try standard parse first
            testcases = JSON.parse(cleanedText);
        } catch (e) {
            console.log("Standard parse failed, trying aggressive array extraction...");
            // If it failed due to trailing text, extract ONLY the first complete array it can find
            const start = cleanedText.indexOf('[');
            const end = cleanedText.lastIndexOf(']');
            if (start !== -1 && end !== -1 && end > start) {
                try {
                    testcases = JSON.parse(cleanedText.substring(start, end + 1));
                } catch (e2) {
                    throw new Error("Failed to parse JSON even after array extraction: " + e.message);
                }
            } else {
                throw e; // Throw original error if no array found
            }
        }

        // If Gemini wrapped it in an object (e.g. { testcases: [...] }) instead of a raw array
        if (testcases !== null && !Array.isArray(testcases)) {
            for (const key of Object.keys(testcases)) {
                if (Array.isArray(testcases[key])) {
                    testcases = testcases[key];
                    break;
                }
            }
        }
        
        if (!Array.isArray(testcases) || testcases.length !== 8) {
            throw new Error(`Gemini did not return exactly 8 test cases. It returned ${testcases ? testcases.length : 'none'}.`);
        }
        
        console.log(`Successfully generated 8 test cases!`);
        return testcases;

    } catch (error) {
        console.error("Error generating test cases with Gemini:", error.message);
        throw error;
    }
}

module.exports = { generateTestCases };
