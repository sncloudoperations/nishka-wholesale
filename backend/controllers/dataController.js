const prisma = require('../utils/prismaClient');

const getTables = async (req, res) => {
    try {
        // Fetch all table names from the public schema
        const tables = await prisma.$queryRaw`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `;

        // Extract just the names
        const tableNames = tables.map(t => t.table_name);
        res.json(tableNames);
    } catch (error) {
        console.error('Error fetching tables:', error);
        res.status(500).json({ error: 'Failed to fetch tables' });
    }
};

const executeSql = async (req, res) => {
    const { query } = req.body;
    const userId = req.user.id;

    if (!query) {
        return res.status(400).json({ error: 'Query is required' });
    }

    // Basic safety check
    const lowerQuery = query.toLowerCase().trim();
    if (lowerQuery.startsWith('drop') || lowerQuery.startsWith('truncate')) {
        console.warn(`[SQL EDITOR] Dangerous query executed by User ${userId}: ${query}`);
    }

    let status = 'SUCCESS';
    let errorMessage = null;
    let result = null;

    try {
        result = await prisma.$queryRawUnsafe(query);

        // Handle BigInt serialization
        result = JSON.parse(JSON.stringify(result, (key, value) =>
            typeof value === 'bigint'
                ? value.toString()
                : value
        ));

        res.json(result);
    } catch (error) {
        status = 'ERROR';
        errorMessage = error.message;
        console.error('Error executing SQL:', error);
        res.status(400).json({ error: error.message });
    } finally {
        // Log the query attempt
        try {
            await prisma.sqlQueryLog.create({
                data: {
                    query,
                    userId,
                    status,
                    errorMessage
                }
            });
        } catch (logError) {
            console.error('Failed to log SQL query:', logError);
        }
    }
};

const getTableData = async (req, res) => {
    const { tableName, page = 1, pageSize = 50 } = req.query;

    if (!tableName) {
        return res.status(400).json({ error: 'Table name is required' });
    }

    const offset = (page - 1) * pageSize;

    try {
        // Validate table name to prevent injection
        const tables = await prisma.$queryRaw`
        SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ${tableName}
    `;

        if (tables.length === 0) {
            return res.status(404).json({ error: 'Table not found' });
        }

        // Safe to interpolate tableName now as we verified it exists in schema
        const totalCountResult = await prisma.$queryRawUnsafe(`SELECT COUNT(*) as count FROM "${tableName}"`);
        const totalCount = Number(totalCountResult[0].count);

        const data = await prisma.$queryRawUnsafe(`SELECT * FROM "${tableName}" LIMIT ${pageSize} OFFSET ${offset}`);

        // Handle BigInt serialization
        const safeData = JSON.parse(JSON.stringify(data, (key, value) =>
            typeof value === 'bigint'
                ? value.toString()
                : value
        ));

        res.json({
            data: safeData,
            pagination: {
                page: Number(page),
                pageSize: Number(pageSize),
                totalCount,
                totalPages: Math.ceil(totalCount / pageSize)
            }
        });

    } catch (error) {
        console.error('Error fetching table data:', error);
        res.status(500).json({ error: 'Failed to fetch table data' });
    }
};

const getQueryHistory = async (req, res) => {
    try {
        const history = await prisma.sqlQueryLog.findMany({
            orderBy: { createdAt: 'desc' },
            take: 100, // Limit to last 100 queries
            include: {
                user: {
                    select: { username: true, name: true }
                }
            }
        });
        res.json(history);
    } catch (error) {
        console.error('Error fetching query history:', error);
        res.status(500).json({ error: 'Failed to fetch query history' });
    }
};

module.exports = {
    getTables,
    executeSql,
    getTableData,
    getQueryHistory
};
