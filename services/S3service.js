// services/S3service.js
const { S3Client } = require('@aws-sdk/client-s3');
const AWS = require('aws-sdk');
const multer = require('multer');
const multerS3 = require('multer-s3');
require('dotenv').config();

const s3 = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    }
});

//configure multers3 storage
const upload = multer({
    storage: multerS3({
        s3,
        bucket: process.env.AWS_S3_BUCKET,
        acl: 'public-read',
        // metadata: (req, file, cb) => {
        //     cb(null, { fieldName: file.fieldname });
        // },
        key: (req, file, cb) => {
            cb(null, `${Date.now()}-${file.originalname}`);
        }
    })
});

module.exports = { upload };

const extractKeyFromS3Url = (url) => {
    try {
        return new URL(url).pathname.slice(1);
    } catch (err) {
        return null;
    }
};

const s3v2 = new AWS.S3({
    region: process.env.AWS_REGION,
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
});

const getSignedUrlForKey = async (key) => {
    return s3v2.getSignedUrlPromise('getObject', {
        Bucket: process.env.AWS_S3_BUCKET,
        Key: key,
        Expires: 3600,
    });
};

module.exports = { upload, extractKeyFromS3Url, getSignedUrlForKey };

// req.file={
// the name of the form field you used: upload.single('file')
//   fieldname: 'file',

//   // the name of the file on the user's computer
//   originalname: 'my-photo.jpg',

//   // how the file was encoded by multer
//   encoding: '7bit',

//   // the mime‐type of the file
//   mimetype: 'image/jpeg',

//   // size in bytes
//   size: 234567,

//   // --- these come from multer‑s3: ---

//   // the S3 bucket you uploaded into
//   bucket: process.env.AWS_S3_BUCKET,

//   // the “key” (path) under which S3 stored the file
//   key: '1689302400000-my-photo.jpg',

//   // whatever ACL you set
//   acl: 'public-read',

//   // useful S3 response fields:
//   contentType: 'image/jpeg',          // same as mimetype
//   storageClass: 'STANDARD',
//   serverSideEncryption: null,
//   metadata: {},                       // your custom metadata, if you set it
//   etag: '"8b1a9953c4611296a827abf8c47804d7"',

//   // the public URL where the file can be fetched
//   location: 'https://my-bucket.s3.amazonaws.com/1689302400000-my-photo.jpg'
// }