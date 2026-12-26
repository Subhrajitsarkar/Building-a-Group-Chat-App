// routes/groupRoutes.js
const express = require('express');
const router = express.Router();

const groupController = require('../controllers/groupController');
const { authenticate } = require('../middleware/auth');
const { upload } = require('../services/S3service');

router.post('/', authenticate, groupController.createGroup);

router.post('/:groupId/makeAdmin', authenticate, groupController.makeAdmin);

router.post('/:groupId/remove', authenticate, groupController.removeUser);

router.post('/:groupId/add', authenticate, groupController.addUser);

router.post('/:groupId/message', authenticate, groupController.postGroupMessage);

router.get('/:groupId/messages', authenticate, groupController.getGroupMessages);

router.post('/:groupId/upload', authenticate, upload.single('file'), groupController.uploadFile);

router.get('/', authenticate, groupController.getAllGroups);

module.exports = router;



// req.file={
//   "fieldname": "file",
//   "originalname": "my-photo.jpg",
//   "encoding": "7bit",
//   "mimetype": "image/jpeg",
//   "size": 234567,
//   "bucket": "your-s3-bucket-name",
//   "key": "1689302400000-my-photo.jpg",
//   "acl": "public-read",
//   "contentType": "image/jpeg",
//   "storageClass": "STANDARD",
//   "serverSideEncryption": null,
//   "metadata": null,
//   "location": "https://your-s3-bucket-name.s3.amazonaws.com/1689302400000-my-photo.jpg",
//   "etag": "\"8b1a9953c4611296a827abf8c47804d7\""
// }
