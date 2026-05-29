# CourseIQ 🚀

CourseIQ is a gamified AI-powered learning platform that generates personalized learning paths for any topic using Google Gemini AI. The application combines AI-generated courses, quizzes, achievements, XP progression, daily quests, and interactive learning experiences to keep users engaged while mastering new skills.

---

## Features

### 🤖 AI-Powered Course Generation

* Generate complete learning roadmaps for any topic.
* AI creates:

  * Chapters
  * Subtopics
  * Lesson content
  * Quiz questions
* Personalized learning based on selected difficulty levels.

### 🎮 Gamified Learning Experience

* XP and Leveling System
* Gems and Rewards
* Daily Quests
* Achievement & Trophy System
* Learning Streak Tracking

### 📚 Interactive Learning

* Structured chapters and lessons
* Quiz-based validation
* Progress tracking
* Course completion rewards

### 👤 User Management

* Secure authentication using Clerk
* User profiles and avatars
* Persistent learning progress
* Cross-session synchronization

### 📊 Progress Analytics

* Learning statistics
* XP history
* Progress visualization
* Achievement tracking

---

## Tech Stack

### Frontend

* React Native
* Expo
* TypeScript
* Expo Router

### Authentication

* Clerk Authentication

### Database

* Supabase PostgreSQL
* Drizzle ORM

### AI Integration

* Google Gemini AI

### Deployment

* Expo Application Services (EAS)

---

## Project Architecture

User
↓
Clerk Authentication
↓
React Context API
↓
Supabase Database
↓
Gemini AI Integration
↓
React Native UI

---

## Main Modules

### Camp

The central learning hub where users generate and manage AI-created courses.

### Quests

Daily challenges and achievement tracking.

### Stats

Learning analytics, XP history, and milestone tracking.

### Profile

User settings, avatar management, and account information.

---

## Installation

### Clone Repository

```bash
git clone https://github.com/madhu123428/CourseIQ.git
cd CourseIQ
```

### Install Dependencies

```bash
npm install
```

### Run Application

```bash
npx expo start
```

---

## Android APK

Download the latest Android APK from the Releases section:

https://github.com/madhu123428/CourseIQ/releases

---

## Build Commands

### APK Build

```bash
eas build -p android --profile preview
```

### Production AAB Build

```bash
eas build -p android --profile production
```

---

## Screenshots

Add screenshots here after uploading them.

### Home Screen

![Home](screenshots/home.png)

### Course Generation

![Course Generation](screenshots/course-generation.png)

### Learning Dashboard

![Dashboard](screenshots/dashboard.png)

---

## Future Improvements

* AI Voice Tutor
* Leaderboards
* Multiplayer Learning Challenges
* Offline Course Access
* Personalized Learning Recommendations
* Course Sharing

---

## Author

Madhu Sudhan

LinkedIn: https://linkedin.com/in/madhusudhan-dev

GitHub: https://github.com/madhusudhan-dev

---

## License

This project is developed for educational and portfolio purposes.
