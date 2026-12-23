import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import {
  S3Client,
  ListObjectsV2Command,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET = process.env.S3_BUCKET_NAME;

app.get("/api/drive", async (req, res) => {
  try {
    const prefix = req.query.folder ? `${req.query.folder.replace(/\/+$/, "")}/` : "";
    const data = await s3.send(
      new ListObjectsV2Command({
        Bucket: BUCKET,
        Prefix: prefix,
        Delimiter: "/",
      })
    );

    const folders = (data.CommonPrefixes || []).map((p) => p.Prefix);
    const files = (data.Contents || [])
      .filter((item) => item.Key !== prefix)
      .map((item) => ({ key: item.Key, size: item.Size }));

    res.json({ folders, files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/upload", async (req, res) => {
  try {
    const { folderName, fileName, fileType } = req.body;
    const cleanFolder = folderName ? `${folderName.trim().replace(/\/+$/, "")}/` : "";

    if (cleanFolder) {
      const check = await s3.send(
        new ListObjectsV2Command({
          Bucket: BUCKET,
          Prefix: cleanFolder,
          MaxKeys: 1,
        })
      );

      if (!check.Contents || check.Contents.length === 0) {
        await s3.send(
          new PutObjectCommand({
            Bucket: BUCKET,
            Key: cleanFolder,
          })
        );
      }
    }

    const fileKey = `${cleanFolder}${fileName}`;
    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: fileKey,
        ContentType: fileType,
      }),
      { expiresIn: 300 }
    );

    res.json({ uploadUrl, key: fileKey });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/download", async (req, res) => {
  try {
    const downloadUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: BUCKET, Key: req.query.key }),
      { expiresIn: 300 }
    );
    res.json({ downloadUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(5000, () => console.log("Drive API running on port 5000"));