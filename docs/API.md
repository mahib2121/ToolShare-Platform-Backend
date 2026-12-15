# Tool Sharing Platform: API Reference

Base URL (local): `http://localhost:7000`

The platform has three kinds of user:

- **Owner**: lists tools for rent and approves or rejects rental requests.
- **Renter**: books tools, pays by Stripe, and writes reviews.
- **Admin**: manages categories, approves new tools, and can see all users.

## Contents

1. [Basics](#1-basics)
2. [How a rental works](#2-how-a-rental-works)
3. [Public](#3-public-no-login)
4. [Owner auth](#4-owner-auth)
5. [Owner profile](#5-owner-profile)
6. [Owner tools](#6-owner-tools)
7. [Owner orders](#7-owner-orders)
8. [Renter auth](#8-renter-auth)
9. [Renter profile](#9-renter-profile)
10. [Renter orders](#10-renter-orders)
11. [Payment](#11-payment)
12. [Reviews](#12-reviews)
13. [Admin auth](#13-admin-auth)
14. [Admin](#14-admin)
15. [Errors](#15-errors)
16. [All routes](#16-all-routes)

---

## 1. Basics

### Authentication

To log in, call the login route for the user type. It returns an `access_token`, which you send on every protected route:

```
Authorization: Bearer <access_token>
```

- A token lasts **30 minutes**. After that, routes return `401` and the user must log in again.
- Each token carries one role. An owner token gets `403` on renter or admin routes, and so on.
- The token's payload is `{ "sub": <user id>, "email": "...", "role": "owner" | "renter" | "admin" }`. **Renter login returns only the token**, so read the renter id from `sub`.

In this doc, **Access** tells you who can call a route:

| Access | Meaning |
|---|---|
| Public | no token needed |
| Owner | owner token |
| Renter | renter token |
| Admin | admin token |
| Self | the id in the URL must be the logged-in user's own id; otherwise `403` |

### Request bodies

- Routes that **upload an image** take `multipart/form-data`. This doc shows their text fields as JSON for readability. In Postman, choose **Body → form-data**, add each field as a Text row, and add the image as a File row.
- All other routes take `application/json`.
- **Pictures are optional everywhere, with no type or size limit.** They are stored on Vercel Blob, and the response gives back a URL. A record saved without a picture has `null` in its picture field, so the frontend should show a placeholder.
- Most routes drop unknown fields without complaint. Renter auth, renter profile and review routes instead **reject** unknown fields with `400`.

### Response values

- Money and prices (`rental_price_per_day`, `total_amount`, `amount`) are Postgres decimals. They come back as **strings** such as `"250.00"` when read from the database, and as numbers in the response that creates the record. Parse them with `Number()`.
- Dates in orders (`start_date`, `end_date`) are `YYYY-MM-DD` strings. Timestamps are ISO 8601 in UTC.
- Passwords are never returned.
- The app's time zone is Asia/Dhaka (`APP_TIMEZONE`), and it decides what "today" is.

---

## 2. How a rental works

```
Owner creates tool ──► status "pending"
Admin approves     ──► status "approved"  (now listed on GET /tools and bookable)

Renter books       ──► order "pending"
Owner approves     ──► order "approved"   (renter has 24 h to pay; other pending
                                            requests for the same tool and days are
                                            rejected automatically)
Renter pays        ──► order "active"
End date passes    ──► order "completed"
```

**Tool status:** `pending` → `approved` or `rejected` (an admin decides once).

**Order status:**

| Status | Meaning |
|---|---|
| `pending` | waiting for the owner |
| `approved` | owner said yes; waiting for payment |
| `rejected` | owner said no, or another request for the same days was approved first |
| `active` | paid; the renter has the tool |
| `completed` | the rental period is over |
| `expired` | not paid within the payment window, or the owner never answered before the start date |

**Dates:** `end_date` is the **return day**. A 3-day rental is `start_date: 2026-12-20`, `end_date: 2026-12-23`, and someone else can book from `2026-12-23`. Price = `rental_price_per_day × days`, added up for each tool.

**Booking rule:** a tool can belong to only one approved or active order on any day. Pending requests don't hold the dates.

A background job runs every 10 minutes to expire unpaid and unanswered orders and to complete finished ones. It also sets each tool's `is_available` to `false` while the tool is out on rent today. `is_available` is for display only; bookings are checked by date.

---

## 3. Public (no login)

### `GET /`

Health check. Returns the text `Hello World!`.

### `GET /tools`

Approved tools, newest first. The owner is limited to public fields.

**Response `200`**

```json
[
  {
    "id": 12,
    "tool_name": "Bosch Cordless Drill",
    "description": "18V drill with 2 batteries and a charger",
    "brand": "Bosch",
    "condition": "Good",
    "rental_price_per_day": "250.00",
    "location": "Dhanmondi, Dhaka",
    "is_available": true,
    "status": "approved",
    "tool_image": "https://xyz.public.blob.vercel-storage.com/tool-image/drill.jpg",
    "category_id": 1,
    "created_at": "2026-12-10T08:30:00.000Z",
    "updated_at": "2026-12-11T09:00:00.000Z",
    "category": { "id": 1, "name": "Power Tools" },
    "owner": {
      "id": 3,
      "name": "Rahim Uddin",
      "profile_image": "https://xyz.public.blob.vercel-storage.com/owner-profile/rahim.jpg"
    }
  }
]
```

### `GET /tools/:id`

One approved tool, in the same shape as above. Returns `404` if the tool doesn't exist or isn't approved.

### `GET /tools/:id/booked-dates`

Taken periods from today on, for a date picker. A new booking may start on an `end_date`.

**Response `200`**

```json
[
  { "start_date": "2026-12-18", "end_date": "2026-12-21" },
  { "start_date": "2026-12-27", "end_date": "2026-12-30" }
]
```

### `GET /owner/category-name`

Categories for a dropdown.

**Response `200`**

```json
[
  { "id": 1, "name": "Power Tools" },
  { "id": 2, "name": "Gardening" },
  { "id": 3, "name": "Plumbing" }
]
```

### `GET /owner/tools`

**Every** tool in every status, without its owner or category.

### `GET /reviews/:id`

One review, with the reviewer's name and photo.

**Response `200`**

```json
{
  "review_id": 4,
  "order_id": 21,
  "rating": 5,
  "review": "Drill worked perfectly, batteries lasted all day.",
  "created_at": "2026-12-24T10:00:00.000Z",
  "updated_at": "2026-12-24T10:00:00.000Z",
  "renter": {
    "renterId": 7,
    "fullName": "Karim Hasan",
    "profileImage": "https://xyz.public.blob.vercel-storage.com/renter-profile/karim.jpg"
  },
  "tool": {
    "id": 12,
    "tool_name": "Bosch Cordless Drill",
    "tool_image": "https://xyz.public.blob.vercel-storage.com/tool-image/drill.jpg"
  }
}
```

---

## 4. Owner auth

### `POST /owner-auth/register`

Access: Public · `multipart/form-data`

| Field | Rules |
|---|---|
| `name` | required |
| `email` | required, valid email, unique |
| `password` | required, at least 6 characters |
| `phone` | required, unique |
| `nidNumber` | required, exactly 10 digits |
| `myfile` | optional profile image |

```json
{
  "name": "Rahim Uddin",
  "email": "rahim@example.com",
  "password": "secret123",
  "phone": "01711000001",
  "nidNumber": "1234567890"
}
```

Optionally send `myfile` = the profile photo. A welcome email is sent.

**Response `201`**

```json
{
  "id": 3,
  "name": "Rahim Uddin",
  "email": "rahim@example.com",
  "phone": "01711000001",
  "profile_image": "https://xyz.public.blob.vercel-storage.com/owner-profile/rahim.jpg",
  "role": "owner",
  "nidNumber": "1234567890",
  "created_at": "2026-12-15T10:00:00.000Z",
  "updated_at": "2026-12-15T10:00:00.000Z"
}
```

### `POST /owner-auth/login`

Access: Public · JSON

```json
{
  "email": "rahim@example.com",
  "password": "secret123"
}
```

**Response `201`**

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "owner": {
    "id": 3,
    "name": "Rahim Uddin",
    "email": "rahim@example.com",
    "role": "owner"
  }
}
```

---

## 5. Owner profile

### `GET /owner/me`

Access: Owner. Returns the logged-in owner's profile, in the same shape as the register response.

### `PATCH /owner/update/:id`

Access: Owner, Self · `multipart/form-data`. **All fields are optional.** Send `myfile` to replace the profile photo.

```json
{
  "name": "Rahim Uddin Ahmed",
  "phone": "01711000099",
  "password": "newsecret123"
}
```

**Response `200`:** the updated owner profile.

### `DELETE /owner/delete/:id`

Access: Owner, Self. Deletes the account and its photo.

**Response `200`:** empty body.

### `GET /owner/listall`

Access: Admin. Returns all owners as an array of owner profiles.

---

## 6. Owner tools

New tools start as `pending` and appear on `GET /tools` once an admin approves them.

| Field | Type | Create | Update | Rules |
|---|---|---|---|---|
| `tool_name` | string | required | optional | max 150 chars |
| `description` | string | required | optional | |
| `brand` | string | required | optional | max 100 chars |
| `condition` | string | required | optional | e.g. `New`, `Good`, `Used` |
| `rental_price_per_day` | number | required | optional | more than 0 |
| `location` | string | required | optional | max 255 chars |
| `category_id` | integer | required | optional | an id from `GET /owner/category-name` |
| `myfile` | file | optional | optional | the tool photo |

### `POST /owner/createtool/:ownerid`

Access: Owner, Self · `multipart/form-data`

```json
{
  "tool_name": "Bosch Cordless Drill",
  "description": "18V drill with 2 batteries and a charger",
  "brand": "Bosch",
  "condition": "Good",
  "rental_price_per_day": 250,
  "location": "Dhanmondi, Dhaka",
  "category_id": 1
}
```

Optionally send `myfile` = the tool photo. Without one, `tool_image` is `null`.

**Response `201`**

```json
{
  "id": 12,
  "tool_name": "Bosch Cordless Drill",
  "description": "18V drill with 2 batteries and a charger",
  "brand": "Bosch",
  "condition": "Good",
  "rental_price_per_day": 250,
  "location": "Dhanmondi, Dhaka",
  "category_id": 1,
  "tool_image": "https://xyz.public.blob.vercel-storage.com/tool-image/drill.jpg",
  "status": "pending",
  "is_available": true,
  "category": { "id": 1, "name": "Power Tools", "created_at": "2026-12-01T00:00:00.000Z" },
  "owner": { "id": 3, "name": "Rahim Uddin", "email": "rahim@example.com", "...": "..." },
  "created_at": "2026-12-15T10:05:00.000Z",
  "updated_at": "2026-12-15T10:05:00.000Z"
}
```

### `GET /owner/tools/:ownerid`

Access: Owner, Self. Returns all of the owner's tools in every status, each with `category` and `owner`.

### `GET /owner/tool/:id`

Access: Owner. Returns one of the owner's own tools in any status. Returns `403` if the tool belongs to another owner.

### `PUT /owner/updatetool/:id`

Access: Owner (own tool) · `multipart/form-data`. **Send only the fields that change.** Send `myfile` only to replace the photo; the old photo is then deleted.

```json
{
  "rental_price_per_day": 300,
  "condition": "Like new"
}
```

**Response `200`:** the updated tool.

### `DELETE /owner/deletetool/:id`

Access: Owner (own tool). Deletes the tool, its photo and its reviews.

**Response `200`:** empty body.

---

## 7. Owner orders

### `GET /owner/orders/:ownerid`

Access: Owner, Self. Returns orders that include the owner's tools, newest first, each with `renter` and `tools`.

**Response `200`**

```json
[
  {
    "id": 21,
    "renter_id": 7,
    "start_date": "2026-12-20",
    "end_date": "2026-12-23",
    "duration_days": 3,
    "total_amount": "750.00",
    "status": "pending",
    "payment_due_at": null,
    "message": "I need it for a weekend shelf project.",
    "created_at": "2026-12-15T11:00:00.000Z",
    "updated_at": "2026-12-15T11:00:00.000Z",
    "renter": {
      "renterId": 7,
      "fullName": "Karim Hasan",
      "email": "karim@example.com",
      "phone": "+8801811000002",
      "profileImage": null,
      "nidNumber": "9876543210",
      "role": 0,
      "createdAt": "2026-12-12T09:00:00.000Z",
      "updatedAt": "2026-12-12T09:00:00.000Z"
    },
    "tools": [
      {
        "id": 12,
        "tool_name": "Bosch Cordless Drill",
        "rental_price_per_day": "250.00",
        "owner": { "id": 3, "name": "Rahim Uddin", "...": "..." },
        "...": "..."
      }
    ]
  }
]
```

### `PUT /owner/orders/:orderid/approve`

Access: Owner. The order must be `pending`, and every tool in it must be the owner's. No body.

This sets the order to `approved` and starts the 24-hour payment window (`payment_due_at`). Other pending requests for the same tools and days become `rejected`. Returns `409` if the dates are already taken.

**Response `200`**

```json
{
  "id": 21,
  "renter_id": 7,
  "start_date": "2026-12-20",
  "end_date": "2026-12-23",
  "duration_days": 3,
  "total_amount": "750.00",
  "status": "approved",
  "payment_due_at": "2026-12-16T11:30:00.000Z",
  "message": "I need it for a weekend shelf project.",
  "tools": [ { "id": 12, "tool_name": "Bosch Cordless Drill", "...": "..." } ],
  "created_at": "2026-12-15T11:00:00.000Z",
  "updated_at": "2026-12-15T11:00:00.000Z"
}
```

### `PATCH /owner/orders/:orderid/reject`

Access: Owner. The order must be `pending`. No body.

**Response `200`:** the order with `"status": "rejected"`.

> Approve uses **PUT** and reject uses **PATCH**.

---

## 8. Renter auth

### `POST /renter-auth/register`

Access: Public · `multipart/form-data`

| Field | Rules |
|---|---|
| `fullName` | required, max 150 chars |
| `email` | required, valid email, unique |
| `password` | required, 8 to 255 characters |
| `nidNumber` | required, digits only |
| `phone` | optional, a valid Bangladesh number |
| `profileImage` | optional image file (note the field name) |

```json
{
  "fullName": "Karim Hasan",
  "email": "karim@example.com",
  "password": "password123",
  "phone": "+8801811000002",
  "nidNumber": "9876543210"
}
```

**Response `201`**

```json
{
  "renterId": 7,
  "fullName": "Karim Hasan",
  "email": "karim@example.com",
  "phone": "+8801811000002",
  "profileImage": null,
  "nidNumber": "9876543210",
  "role": 0,
  "createdAt": "2026-12-12T09:00:00.000Z",
  "updatedAt": "2026-12-12T09:00:00.000Z"
}
```

Returns `409` if the email is taken.

### `POST /renter-auth/login`

Access: Public · JSON

```json
{
  "email": "karim@example.com",
  "password": "password123"
}
```

**Response `200`**

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

The renter id is the token's `sub` claim.

---

## 9. Renter profile

Renter fields use **camelCase** (`fullName`, `profileImage`), while owner and admin fields use snake_case.

### `GET /renter/:id`

Access: Renter (Self) or Admin. Returns the renter profile, in the same shape as the register response.

### `PATCH /renter/:id`

Access: Renter, Self · `multipart/form-data`. **All fields are optional:** `fullName`, `email`, `password`, `phone`, `nidNumber`, and the `profileImage` file. Unknown fields return `400`.

```json
{
  "fullName": "Karim Hasan Chowdhury",
  "phone": "+8801811000099"
}
```

**Response `200`:** the updated renter.

### `DELETE /renter/:id`

Access: Renter (Self) or Admin.

**Response `200`:** empty body.

### `GET /renter`

Access: Admin. Returns all renters.

---

## 10. Renter orders

### `POST /renter/orders`

Access: Renter · JSON. Sends a rental request to the owner.

| Field | Rules |
|---|---|
| `tool_ids` | required, an array of at least 1 integer; every tool must be approved |
| `start_date` | required, `YYYY-MM-DD`, today or later |
| `end_date` | required, `YYYY-MM-DD`, after `start_date` (the return day) |
| `message` | optional, max 1000 chars |

```json
{
  "tool_ids": [12, 15],
  "start_date": "2026-12-20",
  "end_date": "2026-12-23",
  "message": "I need these for a weekend shelf project."
}
```

**Response `201`**

```json
{
  "id": 21,
  "renter_id": 7,
  "start_date": "2026-12-20",
  "end_date": "2026-12-23",
  "duration_days": 3,
  "total_amount": 1200,
  "status": "pending",
  "payment_due_at": null,
  "message": "I need these for a weekend shelf project.",
  "tools": [
    { "id": 12, "tool_name": "Bosch Cordless Drill", "rental_price_per_day": "250.00", "...": "..." },
    { "id": 15, "tool_name": "Makita Jigsaw", "rental_price_per_day": "150.00", "...": "..." }
  ],
  "created_at": "2026-12-15T11:00:00.000Z",
  "updated_at": "2026-12-15T11:00:00.000Z"
}
```

Errors: `400` for bad or past dates, `404` if a tool is missing or not approved, `409` if a tool is already booked on those days.

### `GET /renter/orders`

Access: Renter. Returns the renter's own orders, newest first, each with `tools` and `renter`. Each order has the same shape as above.

---

## 11. Payment

Payment uses Stripe Checkout, in BDT.

1. When an order is `approved`, the frontend calls `POST /payment/create`.
2. The frontend redirects the renter to `checkout_url`.
3. Stripe calls `POST /payment/webhook`, and the order becomes `active`.
4. Stripe redirects the renter to `STRIPE_SUCCESS_URL?session_id=...`. The frontend can then poll `GET /payment/status/:orderId`.

### `POST /payment/create`

Access: Renter (own order) · JSON

```json
{
  "order_id": 21
}
```

**Response `201`**

```json
{
  "message": "Stripe checkout session created",
  "payment_id": 9,
  "transaction_id": "TS-21-1765796400000",
  "amount": 1200,
  "checkout_url": "https://checkout.stripe.com/c/pay/cs_test_a1B2c3..."
}
```

Returns `409` if the order isn't `approved`, the payment window has closed, or the order is already paid. Calling this again for a cancelled or failed payment reuses the same payment record.

### `GET /payment/status/:orderId`

Access: Renter (own order)

**Response `200`**

```json
{
  "payment_status": "paid"
}
```

`payment_status` is one of `unpaid`, `paid` or `cancelled`.

### `POST /payment/webhook`

Called by **Stripe only**. It needs the `stripe-signature` header and the raw request body. It handles `checkout.session.completed`, `checkout.session.expired` and `payment_intent.payment_failed`.

**Response `201`**

```json
{ "received": true }
```

---

## 12. Reviews

Review bodies use **camelCase** keys (`orderId`, `toolId`).

### `POST /reviews`

Access: Renter · JSON

| Field | Rules |
|---|---|
| `orderId` | required integer |
| `toolId` | required integer |
| `rating` | required integer from 1 to 5 |
| `review` | optional, max 1000 chars |

```json
{
  "orderId": 21,
  "toolId": 12,
  "rating": 5,
  "review": "Drill worked perfectly, batteries lasted all day."
}
```

**Response `201`**

```json
{
  "review_id": 4,
  "order_id": 21,
  "rating": 5,
  "review": "Drill worked perfectly, batteries lasted all day.",
  "tool": { "id": 12, "tool_name": "Bosch Cordless Drill", "...": "..." },
  "renter": { "renterId": 7, "fullName": "Karim Hasan", "...": "..." },
  "created_at": "2026-12-24T10:00:00.000Z",
  "updated_at": "2026-12-24T10:00:00.000Z"
}
```

### `GET /reviews/:id`

Access: Public. See [Public](#get-reviewsid).

### `PATCH /reviews/:id`

Access: Renter (own review) · JSON. Both fields are optional.

```json
{
  "rating": 4,
  "review": "Good drill, one battery was a bit weak."
}
```

**Response `200`:** the updated review.

### `DELETE /reviews/:id`

Access: Renter (own review)

**Response `200`**

```json
{ "message": "Review deleted successfully." }
```

---

## 13. Admin auth

The first admin is created from the command line with `npm run seed:admin`, using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` (the password needs at least 8 characters). After that, an admin can create other admins.

### `POST /admin/auth/login`

Access: Public · JSON

```json
{
  "email": "admin@toolshare.com",
  "password": "Admin@12345"
}
```

**Response `200`**

```json
{
  "message": "Login successful",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "admin": {
    "id": 1,
    "full_name": "Site Admin",
    "email": "admin@toolshare.com",
    "role": 1
  }
}
```

### `POST /admin/auth/create`

Access: Admin · `multipart/form-data`

| Field | Rules |
|---|---|
| `full_name` | required, max 150 chars |
| `email` | required, valid email, unique |
| `password` | required, at least 8 characters |
| `phone` | optional, max 20 chars |
| `myfile` | optional profile image |

```json
{
  "full_name": "Nadia Islam",
  "email": "nadia@toolshare.com",
  "password": "StrongPass99",
  "phone": "01911000003"
}
```

**Response `201`**

```json
{
  "message": "Admin created successfully",
  "admin": {
    "id": 2,
    "full_name": "Nadia Islam",
    "email": "nadia@toolshare.com",
    "phone": "01911000003",
    "role": 1
  }
}
```

---

## 14. Admin

Every route below needs an **admin token**.

### `GET /admin/listall`

Returns all admins.

```json
[
  {
    "admin_id": 1,
    "full_name": "Site Admin",
    "email": "admin@toolshare.com",
    "phone": null,
    "profile_image": null,
    "role": 1,
    "created_at": "2026-12-01T00:00:00.000Z",
    "updated_at": "2026-12-01T00:00:00.000Z"
  }
]
```

### `PATCH /admin/tools/:id/status`

Approves or rejects a **pending** tool. Returns `409` if the tool isn't pending.

```json
{
  "status": "approved"
}
```

`status` is `approved` or `rejected`.

**Response `200`:** the tool with its new `status`.

### Categories

| Method | URL | Body | Response |
|---|---|---|---|
| POST | `/admin/categories` | `{ "name": "Power Tools" }` | `201`, the new category |
| GET | `/admin/categories` | none | `200`, all categories, newest first |
| GET | `/admin/categories/:id` | none | `200`, one category |
| PUT | `/admin/categories/:id` | `{ "name": "Electric Tools" }` | `200`, the updated category |
| DELETE | `/admin/categories/:id` | none | `200`, `{ "message": "Category deleted successfully" }` |

A category looks like this:

```json
{
  "id": 1,
  "name": "Power Tools",
  "created_at": "2026-12-01T00:00:00.000Z"
}
```

Returns `409` for a duplicate name, or when deleting a category that tools still use.

### Users

- `GET /owner/listall`: all owners
- `GET /renter`: all renters
- `GET /renter/:id`: one renter
- `DELETE /renter/:id`: delete a renter

---

## 15. Errors

Every error uses this shape:

```json
{
  "statusCode": 400,
  "message": [
    "rental_price_per_day must be a positive number",
    "category_id must be an integer number"
  ],
  "error": "Bad Request"
}
```

For validation errors `message` is an array; for other errors it is a single string.

| Code | When |
|---|---|
| `400` | a field fails validation, an unknown field is sent to a strict route, or dates are wrong |
| `401` | no token; the token is invalid or expired; or the login details are wrong |
| `403` | the token's role isn't allowed here, a Self route has another user's id, or the record belongs to someone else |
| `404` | the record doesn't exist (or a tool isn't approved, on public and booking routes) |
| `409` | a duplicate email or category, the dates are already booked, or the order or tool is in the wrong status for this action |

---

## 16. All routes

| Method | URL | Access |
|---|---|---|
| GET | `/` | Public |
| GET | `/tools` | Public |
| GET | `/tools/:id` | Public |
| GET | `/tools/:id/booked-dates` | Public |
| GET | `/owner/category-name` | Public |
| GET | `/owner/tools` | Public |
| GET | `/reviews/:id` | Public |
| POST | `/owner-auth/register` | Public |
| POST | `/owner-auth/login` | Public |
| GET | `/owner/me` | Owner |
| PATCH | `/owner/update/:id` | Owner, Self |
| DELETE | `/owner/delete/:id` | Owner, Self |
| POST | `/owner/createtool/:ownerid` | Owner, Self |
| GET | `/owner/tools/:ownerid` | Owner, Self |
| GET | `/owner/tool/:id` | Owner |
| PUT | `/owner/updatetool/:id` | Owner |
| DELETE | `/owner/deletetool/:id` | Owner |
| GET | `/owner/orders/:ownerid` | Owner, Self |
| PUT | `/owner/orders/:orderid/approve` | Owner |
| PATCH | `/owner/orders/:orderid/reject` | Owner |
| POST | `/renter-auth/register` | Public |
| POST | `/renter-auth/login` | Public |
| GET | `/renter/:id` | Renter (Self) or Admin |
| PATCH | `/renter/:id` | Renter, Self |
| DELETE | `/renter/:id` | Renter (Self) or Admin |
| POST | `/renter/orders` | Renter |
| GET | `/renter/orders` | Renter |
| POST | `/payment/create` | Renter |
| GET | `/payment/status/:orderId` | Renter |
| POST | `/payment/webhook` | Stripe |
| POST | `/reviews` | Renter |
| PATCH | `/reviews/:id` | Renter |
| DELETE | `/reviews/:id` | Renter |
| POST | `/admin/auth/login` | Public |
| POST | `/admin/auth/create` | Admin |
| GET | `/admin/listall` | Admin |
| PATCH | `/admin/tools/:id/status` | Admin |
| POST | `/admin/categories` | Admin |
| GET | `/admin/categories` | Admin |
| GET | `/admin/categories/:id` | Admin |
| PUT | `/admin/categories/:id` | Admin |
| DELETE | `/admin/categories/:id` | Admin |
| GET | `/owner/listall` | Admin |
| GET | `/renter` | Admin |
