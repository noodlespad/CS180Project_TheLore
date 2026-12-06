# CS180Project_FoodLore
Food Lore is a recipe discovery and sharing web application developed for CS180 Software Engineering at the University of California, Riverside. The application is designed to help users find recipes, save favorites, create and manage their own recipes, and organize ingredients for meals.

Users can create an account, log in, search for recipes, save favorite recipes, create recipe drafts, publish and edit recipes, manage their profile, and add recipe ingredients to a shopping cart. Food Lore combines recipes from TheMealDB API with user-created content stored in a PostgreSQL database.

Features:

-User registration and login

-User profiles

-Recipe search and discovery

-Integration with TheMealDB API

-Save and manage favorite recipes

-Create and publish recipes

-Save recipe drafts

-Edit user-created recipes

-Recipe detail pages

-Shopping cart / ingredient management

-Persistent user data using PostgreSQL

-Automated testing with Vitest and React Testing Library


Tech Stack:

Frontend: Next.js, React, TypeScript

Backend: Next.js API Routes

Database: PostgreSQL with Neon

External API: TheMealDB

Testing: Vitest, React Testing Library

Styling: CSS / Tailwind CSS

## Getting Started

### Prerequisites

Make sure you have the following installed:

- Node.js
- npm
- Git

This project also requires access to a PostgreSQL database hosted on **Neon**.

---

### 1. Clone the Repository

```bash
git clone https://github.com/noodlespad/CS180Project_TheLore.git
cd CS180Project_TheLore/food-lore-client
```

---

### 2. Install Dependencies

Install all required dependencies:

```bash
npm install
```

---

### 3. Configure Environment Variables

Create a file named `.env.local` inside the `food-lore-client` directory.

Inside `.env.local`, add:

```env
DATABASE_URL=your_neon_database_connection_string
```

Replace `your_neon_database_connection_string` with a valid Neon PostgreSQL connection string.

The format will look similar to:

```env
DATABASE_URL=postgresql://username:password@hostname/database?sslmode=require
```

---

### 4. Run the Development Server

Start the development server:

```bash
npm run dev
```

Then open:

```text
http://localhost:3000
```

in your browser.

---

## Running Tests

Run the test suite with:

```bash
npm run test
```

To run the tests once without watch mode:

```bash
npm run test:run
```

If test coverage is configured, run:

```bash
npm run test:coverage
```

---

## Production Build

To create a production build:

```bash
npm run build
```

To run the production build:

```bash
npm start
```

---

## Database

Food Lore uses **PostgreSQL hosted through Neon** for persistent application data.

The database is used for:

- User accounts
- Authentication sessions
- User-created recipes
- Draft recipes
- Favorites
- Shopping cart data

The application reads the database connection string from the `DATABASE_URL` environment variable.

Database credentials are intentionally excluded from the Git repository for security.
