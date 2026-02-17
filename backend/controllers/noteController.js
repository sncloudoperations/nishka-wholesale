const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Get all notes for the logged-in user
exports.getNotes = async (req, res) => {
    try {
        const userId = req.user.id; // Assuming auth middleware adds user to req
        const notes = await prisma.stickyNote.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' }
        });
        res.json(notes);
    } catch (error) {
        console.error('Error fetching notes:', error);
        res.status(500).json({ message: 'Error fetching notes' });
    }
};

// Create a new note
exports.createNote = async (req, res) => {
    try {
        const userId = req.user.id;
        const { content, x, y, color } = req.body;

        const newNote = await prisma.stickyNote.create({
            data: {
                userId,
                content: content || '',
                x: x || 100,
                y: y || 100,
                color: color || '#feff9c'
            }
        });

        res.status(201).json(newNote);
    } catch (error) {
        console.error('Error creating note:', error);
        res.status(500).json({ message: 'Error creating note' });
    }
};

// Update a note
exports.updateNote = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        const { content, x, y, width, height, color } = req.body;

        // Ensure the note belongs to the user
        const existingNote = await prisma.stickyNote.findFirst({
            where: { id: parseInt(id), userId }
        });

        if (!existingNote) {
            return res.status(404).json({ message: 'Note not found' });
        }

        const updatedNote = await prisma.stickyNote.update({
            where: { id: parseInt(id) },
            data: {
                content,
                x,
                y,
                width,
                height,
                color
            }
        });

        res.json(updatedNote);
    } catch (error) {
        console.error('Error updating note:', error);
        res.status(500).json({ message: 'Error updating note' });
    }
};

// Delete a note
exports.deleteNote = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        // Ensure the note belongs to the user
        const existingNote = await prisma.stickyNote.findFirst({
            where: { id: parseInt(id), userId }
        });

        if (!existingNote) {
            return res.status(404).json({ message: 'Note not found' });
        }

        await prisma.stickyNote.delete({
            where: { id: parseInt(id) }
        });

        res.json({ message: 'Note deleted successfully' });
    } catch (error) {
        console.error('Error deleting note:', error);
        res.status(500).json({ message: 'Error deleting note' });
    }
};
