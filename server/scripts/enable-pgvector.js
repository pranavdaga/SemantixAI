const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function enablePgVector() {
    console.log('── DB: Enabling pgvector Extension ──');
    try {
        await prisma.$executeRawUnsafe('CREATE EXTENSION IF NOT EXISTS vector;');
        console.log('✓ pgvector extension enabled successfully');

        const res = await prisma.$queryRawUnsafe('SELECT extname FROM pg_extension WHERE extname = \'vector\';');
        console.log('Extension check:', res);
    } catch (err) {
        console.error('❌ Failed to enable pgvector:', err.message);
        console.error('Note: Ensure your PostgreSQL user has superuser or local extension creation permissions.');
    } finally {
        await prisma.$disconnect();
    }
}

enablePgVector();
