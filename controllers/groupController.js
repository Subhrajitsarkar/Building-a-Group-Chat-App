// controllers/groupController.js
const Group = require('../models/groupModel');
const GroupMember = require('../models/groupMemberModel');
const GroupChat = require('../models/groupChatModel');
const User = require('../models/userModel');

exports.createGroup = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ message: 'Group name is required' });

        const group = await Group.create({ name, createdBy: req.user.id });
        // Creator is set as admin automatically.
        await GroupMember.create({ userId: req.user.id, groupId: group.id, isAdmin: true });
        res.status(201).json({ message: 'Group created', group });
    } catch (err) {
        console.error('Error creating group:', err);
        res.status(500).json({ message: 'Error creating group' });
    }
};

exports.addUser = async (req, res) => {
    try {
        const { groupId } = req.params;
        const mobile = req.body.mobile;
        if (!mobile) return res.status(400).json({ message: 'Mobile number is required' });

        // Look up the user by mobile number.
        const user = await User.findOne({ where: { number: mobile } });
        if (!user) return res.status(404).json({ message: 'User not found with given mobile number' });
        const userId = user.id;

        const group = await Group.findByPk(groupId);
        if (!group) return res.status(404).json({ message: 'Group not found' });

        // Only an admin of the group can add members.
        const requesterIsAdmin = await GroupMember.findOne({ where: { groupId, userId: req.user.id, isAdmin: true } });
        if (!requesterIsAdmin) return res.status(403).json({ message: 'Only admins can add members' });

        // Prevent duplicate entries.
        const existingMember = await GroupMember.findOne({ where: { groupId, userId } });
        if (existingMember) return res.status(409).json({ message: 'User already in group' });

        await GroupMember.create({ userId, groupId });

        // Notify the added user and update the group room.
        const io = req.app.get('io');
        io.to(`user-${userId}`).emit('added-to-group', {
            groupId,
            message: 'You have been added to the group.'
        });
        io.to(String(groupId)).emit('group-members-updated', { groupId, action: 'add', userId });

        res.json({ message: 'User added to group' });
    } catch (err) {
        console.error('Error adding user to group:', err);
        res.status(500).json({ message: 'Error adding user to group' });
    }
};

exports.makeAdmin = async (req, res) => {
    try {
        const { groupId } = req.params;
        const mobile = req.body.mobile;
        if (!mobile) return res.status(400).json({ message: 'Mobile number is required' });

        // Look up the user by mobile number.
        const user = await User.findOne({ where: { number: mobile } });
        if (!user) return res.status(404).json({ message: 'User not found with given mobile number' });
        const userId = user.id;

        const group = await Group.findByPk(groupId);
        if (!group) return res.status(404).json({ message: 'Group not found' });

        // Only an admin of the group can make someone an admin.
        const requesterIsAdmin = await GroupMember.findOne({ where: { groupId, userId: req.user.id, isAdmin: true } });
        if (!requesterIsAdmin) return res.status(403).json({ message: 'Only admins can make others admins' });

        await GroupMember.update({ isAdmin: true }, { where: { groupId, userId } });

        const io = req.app.get('io');
        io.to(`user-${userId}`).emit('updated-group-admin', {
            groupId,
            isAdmin: true,
            message: 'You have been made an admin in the group.'
        });
        io.to(String(groupId)).emit('group-members-updated', { groupId, action: 'makeAdmin', userId });

        res.json({ message: 'User made admin' });
    } catch (err) {
        console.error('Error making user admin:', err);
        res.status(500).json({ message: 'Error making user admin' });
    }
};

exports.removeUser = async (req, res) => {
    try {
        const { groupId } = req.params;
        const mobile = req.body.mobile;
        if (!mobile) return res.status(400).json({ message: 'Mobile number is required' });

        // Look up the user by mobile number.
        const user = await User.findOne({ where: { number: mobile } });
        if (!user) return res.status(404).json({ message: 'User not found with given mobile number' });
        const userId = user.id;

        const group = await Group.findByPk(groupId);
        if (!group) return res.status(404).json({ message: 'Group not found' });

        // Only an admin of the group can remove members.
        const requesterIsAdmin = await GroupMember.findOne({ where: { groupId, userId: req.user.id, isAdmin: true } });
        if (!requesterIsAdmin) return res.status(403).json({ message: 'Only admins can remove members' });

        await GroupMember.destroy({ where: { groupId, userId } });

        const io = req.app.get('io');
        io.to(`user-${userId}`).emit('removed-from-group', {
            groupId,
            message: 'You have been removed from the group.'
        });
        io.to(String(groupId)).emit('group-members-updated', { groupId, action: 'remove', userId });

        res.json({ message: 'User removed from group' });
    } catch (err) {
        console.error('Error removing user from group:', err);
        res.status(500).json({ message: 'Error removing user from group' });
    }
};

exports.postGroupMessage = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { message } = req.body;
        if (!message) return res.status(400).json({ message: 'Message is required' });

        const newMessage = await GroupChat.create({ message, groupId, userId: req.user.id });
        let populatedMessage = await GroupChat.findOne({
            where: { id: newMessage.id },
            include: [{ model: User, attributes: ['name'] }]
        });
        populatedMessage = populatedMessage.get({ plain: true });

        const io = req.app.get('io');
        io.to(String(groupId)).emit('new-group-message', populatedMessage);
        res.status(201).json(populatedMessage);
    } catch (err) {
        console.error('Error sending message:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getGroupMessages = async (req, res) => {
    try {
        const messages = await GroupChat.findAll({
            where: { groupId: req.params.groupId },
            include: [{ model: User, attributes: ['name'] }],
            order: [['createdAt', 'ASC']]
        });
        res.json(messages);
    } catch (err) {
        console.error('Error fetching messages:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.uploadFile = async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'File is required' });

        const { groupId } = req.params;
        const newMessage = await GroupChat.create({
            message: req.body.caption || '',
            fileUrl: req.file.location,
            groupId,
            userId: req.user.id
        });

        const populatedMessage = await GroupChat.findOne({
            where: { id: newMessage.id },
            include: [{ model: User, attributes: ['name'] }]
        });

        const io = req.app.get('io');
        io.to(String(groupId)).emit('new-group-message', populatedMessage);
        res.status(201).json(populatedMessage);
    } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ message: 'File upload failed' });
    }
};

exports.getAllGroups = async (req, res) => { //fetchGroups()
    try {
        const groups = await req.user.getGroups({ joinTableAttributes: ['isAdmin'] });  //while you are looking through the GroupMember table to find all the groups for this user, please also grab the value from the isAdmin column for each of those connections and include it in the results
        res.json(groups);
    } catch (err) {
        console.error('Error fetching groups:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};
