const dotenv = require('dotenv');
dotenv.config();
const express = require('express');
const cors = require('cors');
const db = require('./db');
const {generateTestCases} = require('./gemini');
const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

app.get('/health', (req,res) => {
    res.json({
        status: 'ok',
        message: 'LeetCases Backend is running sucessfully!'
    })
})

app.post('/api/generate', async(req,res) => {
    const {problemNumber , problemDescription, problemTitle } = req.body;

    if(!problemDescription || !problemNumber) {
        return res.status(400).json({
            error : 'problem number and problem description is required'
        });
    }

    try {
        await db.query(
            `INSERT INTO problems (problem_id,title) VALUES ($1,$2) ON CONFLICT (problem_id) DO NOTHING`,
            [problemNumber,problemTitle || `Problem ${problemNumber}`]
        );

        const countResult = await db.query(
            'select COUNT(*) FROM testcase_groups WHERE problem_id = $1',[problemNumber]
        );
        const groupCount = parseInt(countResult.rows[0].count,10);

        if(groupCount >= 5) {
            console.log(`Problem ${problemNumber} already has ${groupCount} groups. Returning a random existing group.`);
            const randomGroupResult = await db.query(
                'SELECT testcases FROM testcase_groups WHERE problem_id = $1 ORDER BY RANDOM() LIMIT 1',[problemNumber]     
            );
            return res.json({
                source : 'database',
                testcases : randomGroupResult.rows[0].testcases 
            });
        }
        console.log(`Problem ${problemNumber} has ${groupCount} groups. Generating new ones with Gemini...`);
        const newTestCases = await generateTestCases(problemNumber, problemDescription);
        await db.query(`INSERT INTO testcase_groups (problem_id, testcases) VALUES ($1,$2)`, [problemNumber, JSON.stringify(newTestCases)]);
        return res.json({
            source : 'gemini',
            testcases : newTestCases 
        });
    }catch(error) {
        console.error('Error in /api/generate:',error);
        res.status(500).json({
            error : 'An error occurred while generating testcases'
        });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port http://localhost:${PORT}`);
})