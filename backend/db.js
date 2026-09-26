const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString : process.env.DATABASE_URL,
    ssl: {
        require : true,
    }
});

pool.connect((err,client,release) => {
    if(err) {
        return console.log('Error connecting to neon PostgreSQL:',err.stack);
    }
    console.log('successfully connected to Neon PostgreSQL database!');
    release();
});

module.exports = pool;