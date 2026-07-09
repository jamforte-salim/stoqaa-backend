# Upload

**Base path:** `/v1/upload`  
**Auth:** Any authenticated user

Image uploads are stored on **Cloudinary** when configured.

## Environment variables

```env
CLOUDINARY_ENABLED=true
CLOUDINARY_CLOUD_NAME=your-cloud
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
CLOUDINARY_FOLDER=stoqaa
```

If Cloudinary is disabled or misconfigured, uploads return `503` with code `CLOUDINARY_UNAVAILABLE`.

## Upload image

```http
POST /v1/upload
Authorization: Bearer <token>
Content-Type: multipart/form-data

image: <file>
```

| Constraint | Value |
|------------|-------|
| Field name | `image` |
| Max size | 5 MB |
| Allowed types | JPEG, PNG, WebP, GIF |

### Response

```json
{
  "message": "Image uploaded",
  "data": {
    "url": "https://res.cloudinary.com/.../image.jpg",
    "secureUrl": "https://res.cloudinary.com/.../image.jpg",
    "publicId": "stoqaa/abc123",
    "width": 800,
    "height": 600,
    "format": "jpg",
    "bytes": 45231,
    "resourceType": "image"
  }
}
```

Use `data.url` when saving product `imageUrl`.

## Delete image

```http
DELETE /v1/upload
Authorization: Bearer <token>
Content-Type: application/json

{
  "publicId": "stoqaa/abc123"
}
```

Accepts either a `publicId` or full Cloudinary URL.
