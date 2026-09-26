# Tayto Connect

BUILD A COMPLETE, PRODUCTION-READY WEB APP CALLED tayo 

Use the supplied Tayto logo/image as the official brand logo. Do NOT create a different logo. Use the exact supplied logo throughout the entire application: splash/loading screen, authentication pages, header, navigation, profile, empty states, favicon/app icon, admin dashboard, notifications and all other appropriate locations. Keep the logo proportional and never stretch or distort it.

1. PRODUCT

Tayto is a modern dating + social web application where users can create profiles, discover nearby compatible people, like/save profiles, create posts, and communicate through private messages.

The application must be:

Professional

Modern

Mobile-first

Fully responsive on phone, tablet and desktop

Fast and smooth

Accessible

Secure

Production-ready

Native-app-like on mobile

No horizontal overflow

No broken layouts

No fake/demo functionality

Do not remove or redesign existing functionality when implementing individual features. All implemented actions must actually work with the backend/database.



2. USER REGISTRATION

First-time users must register with:

Full name

Email

Password

Implement secure authentication:

Email/password authentication

Password hashing through the authentication provider

Email verification

Secure sessions

Logout

Password reset

Duplicate email prevention

Account status checking

After successful registration/login, users must complete onboarding before accessing Home.



3. PROFILE ONBOARDING

The onboarding process must be mandatory.

Step 1 — Profile Photos

Ask the user to upload up to 4 profile images.

Rules:

Minimum: 1 image

Maximum: 4 images

First image is required

Images 2–4 are optional

Allow camera capture and gallery/file upload

Compress images appropriately

Validate image type and size

Show upload progress

Allow replacing/deleting optional images

Mandatory Camera Verification/Profile Photo

After the user completes the normal image selection process, require the user to open the device camera and take a fresh photo.

The fresh camera photo must:

Be captured directly from the camera

Be uploaded to the server

Become the user’s primary profile photo

Replace the previous primary photo

Not be selectable from an old gallery image for this step

Do not bypass this step.

Show a clear instruction:

“Take a new photo with your camera to continue.”

Handle camera permissions gracefully.



4. PERSONAL INFORMATION

After the camera-photo step, collect:

Gender

Required:

Male

Female

Prefer not to say (optional depending on matching configuration)

Date of birth

Required.

Validate age before allowing access to the application.

Tayto must enforce an adult-only dating environment. Do not allow underage accounts.

Bio

Allow the user to write a short personal description.

Example fields:

About me

Interests

Short bio

The user must be able to edit this later.



5. HOME

After onboarding is complete, redirect the user to Home.

Home is the primary discovery screen.

Display:

Profile cards

Profile photo

Name

Age

Gender

Short bio

Distance/location label such as “Jigjiga”

Like button

Pass/skip button

Optional message button

Additional profile photos

Verification indicator when applicable

Do NOT expose private IP address, exact coordinates, device information, operating system, CPU, ISP or other private technical information to normal users.

Users may see an approximate location such as:

Jigjiga

Fafan

Somali Region

Ethiopia

Never expose a user’s exact home coordinates or precise address.



6. SMART LOCATION-BASED MATCHING

Tayto must prioritize discovery based on geographic proximity.

Use server-side location resolution.

Possible location hierarchy:

Same city

Same district/zone/administrative area

Same regional state

Same country

Wider discovery if necessary

Example:

If a male user is in Jigjiga:

First show available female users in:

Jigjiga

Fafan

Somali Regional State

Ethiopia

Wider available users if no suitable nearby results exist

Apply the equivalent logic for female users.

Matching must consider the user’s selected gender preference.

Do NOT assume gender from IP or location.



7. LOCATION DATA

When a user connects to the application, the backend may record the public IP address for security, abuse prevention, analytics and approximate location services, subject to applicable privacy requirements.

Use a trusted IP geolocation provider/server-side lookup.

Store, when available:

Public IP

Country

Region/state

Administrative area

City

ISP

ASN

Approximate coordinates

Timezone

Organization

IP range/domain

Detection timestamp

Important:

IP geolocation is approximate and must NOT be presented as exact GPS location.

Never claim an IP address proves an exact physical location.

Do not expose this technical information to ordinary users.

Restrict it to authorized administrators/security personnel.

Protect it with strict role-based access control.

Keep audit logs for administrator access.

Apply appropriate data retention/deletion rules.

If browser GPS is requested, ask the user’s permission explicitly. Never silently access precise GPS.



8. ADMIN-ONLY USER TECHNICAL INFORMATION

Create an administrator-only User Intelligence/Security section.

For each user, authorized administrators may see information such as:

Public IP:
139.64.166.72

Country:
Ethiopia

State:
Somali State

Region:
Fafan

City:
Jigjiga

ISP:
Ethio Telecom

ASN:
AS24757

Approximate coordinates:
9.3528, 42.7997

Timezone:
Africa/Addis_Ababa

Organization:
IP Pool for NAT JG GER

IP range/domain:
ethiotelecom.et

Device type:
Desktop

Operating system:
Windows

Last active:
timestamp

Latitude/Longitude:
Only if obtained legitimately from an authorized location source.

Accuracy:
Approximate accuracy value when provided by the source.

Language:
Browser/app language.

Sessions:
Example:

Desktop • Windows
IP: xxx.xxx.xxx.xxx
Last seen: timestamp

Mobile • iOS
IP: xxx.xxx.xxx.xxx
Last seen: timestamp

This information must NEVER be displayed on another user’s public profile.



9. NAVIGATION

Create a beautiful bottom navigation bar on mobile and a suitable sidebar/navigation layout on desktop.

Exactly 5 primary sections:

1. HOME

People discovery and recommended profiles.

2. FEED

Posts only.

Feed supports:

Images

Videos

Text

Likes

Comments

Sharing where appropriate

Delete own posts

Report posts

Admin moderation

3. LIKED

A saved list of profiles the user has liked.

Display:

Profile image

Name

Age

Approximate location

Like status

Open profile

Start conversation where permitted

Prevent duplicate likes.

4. MESSAGES

Private conversations.

Features:

Conversation list

New messages

Read/unread status

Search conversations

Text messages

Images

Video

Voice/audio messages if supported

Message timestamps

Online/last-seen indicator where privacy settings permit

Delete own message

Report conversation/user

Block user

5. PROFILE

User profile management.

Display:

Primary profile photo

Other photos

Name

Age

Gender

Location label

Bio

Posts

Edit profile

Change photos

Change bio

Change basic information

Include a small Settings area with only important settings:

Account

Privacy

Notifications

Blocked users

Password/security

Logout

Delete account



10. PROFILE DISCOVERY

Create a polished swipe/card-style discovery experience.

Each card should include:

Main photo

Name

Age

Approximate location

Bio

Additional photos

Like

Pass

Open profile

Avoid repeatedly showing the same person after the user has already passed/liked them unless the matching algorithm intentionally allows resurfacing.



11. LIKES AND MATCHING

When User A likes User B:

Store:

Liker ID

Liked user ID

Timestamp

If User B also likes User A, create a Match.

Show:
“You matched!”

Then allow the users to start a conversation.

Prevent:

Duplicate likes

Self-likes

Likes against blocked users

Interaction with banned/suspended accounts



12. FEED SYSTEM

Users can create posts containing:

Text

Image

Video

Post features:

Like

Comment

Delete own post

Report

Timestamp

Media must be stored securely.

Generate thumbnails for videos where appropriate.

Implement pagination/infinite scrolling.

Do not load the entire feed at once.



13. MESSAGING SYSTEM

Build real-time/private messaging.

Message types:

Text

Image

Video

Audio/voice

Each message must contain:

Sender

Receiver/conversation

Message type

Content/media reference

Timestamp

Read status

Support:

Real-time updates

Typing indicator

Read receipts

Message deletion according to defined rules

Block/report

Conversation deletion/archive

Users must only access conversations they are authorized to access.



14. ADMIN PANEL

Create a completely separate, professional Admin Dashboard.

Admin access must be protected by role-based authorization.

Normal users must NEVER access admin pages or admin APIs.

Dashboard should contain attractive cards and charts.

Top statistics:

Total Users

Active Users

New Users

Total Matches

Total Likes

Total Messages

Total Posts

Active Bans

Active Blocks

Reported Posts

Reported Users

Online/Recently Active Users

Use professional charts 📊 for:

User growth

Daily registrations

Active users

Posts

Messages

Matches

Reports

Bans

Login/activity trends



15. ADMIN USER MANAGEMENT

Admin can:

Search users

Filter users

View profile

View account status

Edit permitted profile information

Suspend account

Ban account

Unban account

Block account where appropriate

Delete account

View reports

View activity/security information according to permissions

When an administrator bans/suspends a user:

The restriction must immediately take effect across:

Web app

Authentication/session

API

Messaging

Posts

Likes

Matching

Profile visibility

Do not implement a fake UI-only ban.

Every sensitive admin action must be recorded in an audit log.



16. ADMIN POST MANAGEMENT

Admin can view and manage all posts.

Post types:

Text

Image

Video

Admin can:

Open post

View media

Delete post

Hide/remove violating content

Review reports

Identify author

View timestamps

Record moderation reason

When deleted by admin, the post must actually disappear from the user feed and backend database/storage according to the application’s deletion policy.



17. ADMIN MESSAGE MANAGEMENT

Create an authorized moderation/support interface for reviewing reported or legally/operationally authorized conversations.

Administrators with the required permission may view conversation content including:

Text

Images

Videos

Audio

Display conversations in the same visual style as the users see them so that the context is understandable.

However:

Do not provide unrestricted secret surveillance as a default feature.

Require explicit admin permissions.

Log every access.

Display a reason/purpose where appropriate.

Protect private messages from unauthorized staff.

Follow applicable privacy and data-protection requirements.

Authorized administrators may send a message to a user from the admin support/moderation system where this is part of the product’s support functionality.

Clearly identify admin/support messages to users.



18. REPORTING & MODERATION

Users can report:

User

Post

Message

Profile

Media

Report reasons:

Harassment

Spam

Fake profile

Inappropriate content

Scam/fraud

Threats

Other

Admin dashboard must have a Moderation Center.

Show:

Open reports

Under review

Resolved

Rejected

Action taken



19. ADMIN SIDEBAR

Create a professional admin sidebar:

Dashboard
Users
Reports
Posts
Messages
Matches
Likes
Moderation
Bans
Blocks
Locations
Sessions/Security
Analytics
Admin Accounts
Audit Logs
System Settings

Use modern icons and clean spacing.



20. ADMIN ANALYTICS

Provide charts for:

User registrations:

Today

7 days

30 days

90 days

Activity:

Daily active users

Weekly active users

Monthly active users

Content:

Posts per day

Messages per day

Matches per day

Reports per day

Location analytics should be aggregated where possible rather than exposing unnecessary individual location information.



21. DATABASE

Create a proper relational database structure.

Suggested entities:

users
profiles
profile_photos
user_preferences
likes
matches
posts
post_media
post_likes
comments
conversations
conversation_members
messages
message_media
reports
blocks
bans
user_sessions
login_events
ip_location_records
admin_users
admin_roles
admin_permissions
admin_audit_logs
notifications

Use foreign keys and indexes.

Important indexes:

user ID

email

city

region

country

gender

date of birth

active status

created_at

last_active

conversation ID

post ID



22. SECURITY

Implement:

Secure authentication

Authorization on every protected API

Role-based access control

Admin-only endpoints

Input validation

File type validation

File size limits

Secure media storage

Rate limiting

Abuse prevention

CSRF protection where applicable

XSS protection

SQL injection protection

Secure cookies/session handling

Password reset security

Email verification

Audit logs

Account suspension enforcement

API authorization checks

Never trust information sent by the client.

The server must verify:

User identity

User role

Account status

Ownership of posts

Ownership of messages

Permissions

Match/like relationships



23. PRIVACY

Implement privacy by design.

Private technical information such as:

IP

ISP

ASN

device

operating system

CPU

session IP history

approximate coordinates

must be restricted to authorized administrators/security roles.

Never expose exact coordinates to other users.

Normal users should only see an approximate location label such as:
“Jigjiga, Ethiopia”

Do not expose sensitive technical information through frontend APIs.



24. RESPONSIVE DESIGN

The application must work perfectly on:

iPhone

Android

Tablet

Laptop

Desktop

Large desktop displays

Mobile:

Bottom navigation

Touch-friendly buttons

Safe-area support

No horizontal scrolling

No overlapping elements

Desktop:

Expanded content area

Professional sidebar/header

Cards use available width

Admin dashboard uses desktop-optimized layouts



25. VISUAL DESIGN

Create a premium dating/social-media visual style.

Use:

Clean cards

Smooth animations

Beautiful profile layouts

Modern icons

Rounded components

Clear typography

Professional spacing

Elegant empty states

Skeleton loading

Smooth transitions

Responsive media

Tayto branding must remain consistent everywhere.

The supplied Tayto logo is the single official brand identity.



26. EMPTY STATES

Create polished empty states:

No nearby users:
“No people nearby yet.”

No likes:
“People you like will appear here.”

No messages:
“Your conversations will appear here.”

No posts:
“Your feed is waiting for something new.”

No matches:
“Keep discovering people who match your interests.”



27. ERROR HANDLING

Never show technical errors to normal users.

Show friendly messages such as:

“Something went wrong. Please try again.”

“Your session has expired.”

“This account is unavailable.”

“This profile is no longer available.”

“Upload failed. Please try again.”

Log detailed technical errors securely on the backend.



28. PERFORMANCE

Optimize:

Images

Video

Database queries

Feed loading

Profile discovery

Messages

Admin charts

Use:

Lazy loading

Pagination

Image compression

Video thumbnails

Caching where appropriate

Database indexes

Optimized API queries

Do not load thousands of users/posts/messages at once.



29. ACCOUNT STATUS

Every request must check account status.

Statuses:

Active

Suspended

Banned

Deleted

Banned users must not be able to:

Login

Send messages

Create posts

Like users

Appear in discovery

Create matches

Suspended users must receive an appropriate explanation.



30. FINAL REQUIREMENT

Build Tayto as a REAL full-stack application.

Do not create:

Fake buttons

Fake statistics

Fake users

Fake messages

Fake admin actions

Frontend-only bans

Frontend-only deletes

Mock APIs pretending to work

Every major action must connect to the actual backend/database.

The final result must feel like a polished production dating/social application rather than a prototype.

Preserve the supplied Tayto logo and use it consistently throughout the entire product.

Before finishing, test:

Registration

Login

Email verification

Onboarding

Required camera photo

Profile creation

Gender selection

Date-of-birth validation

Home discovery

Location matching

Likes

Matches

Feed

Posts

Comments

Messaging

Media messages

Profile editing

Blocking

Reporting

Admin login

User ban

User suspension

User deletion

Post deletion

Moderation

Admin analytics

Audit logs

Responsive mobile UI

Responsive desktop UI

Security/authorization

Privacy protections

Fix all errors found during testing before considering the application complete.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d12fe0ba-73d3-4289-9597-1bbcec1b16ca).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
