# 🎬 CineSolve

A comprehensive movie review and streaming platform that combines newsletter automation with a streaming interface.

**Version**: v102.3.0

## 🌟 Features

### 📧 CineSolve Newsletter
- Automated newsletter generation from Notion database
- Rich text editor for custom introductions
- Preview functionality before sending
- Categorized movie listings (Cinema, Movies, TV Shows)
- Beautiful email templates using React Email
- Integration with Listmonk for subscriber management

### 🎥 CineSolve Watch
- Modern streaming interface
- Movie streaming powered by Movie of the Night API
- Newsletter subscription portal
- Beautiful, responsive design
- Seamless user experience

## 🛠 Tech Stack

- **Framework**: Next.js (App Router for Watch, Pages Router for Newsletter)
- **UI Libraries**: 
  - Material-UI (Newsletter)
  - Tailwind CSS (Watch)
- **APIs & Services**:
  - Notion API for content management
  - Listmonk for newsletter delivery
  - React Email for email templates
  - Movie of the Night API for streaming sources
- **Development**:
  - TypeScript
  - ESLint
  - Prettier

## 🚀 Getting Started

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   cd cinesolve-watch && npm install
   ```

3. Set up environment variables:
   ```env
   # Root .env.local
   NOTION_API_KEY=your_notion_api_key
   NOTION_DATABASE_ID=your_database_id
   LISTMONK_API_KEY=your_listmonk_api_key
   LISTMONK_API_URL=your_listmonk_url

   # cinesolve-watch/.env.local
   NEXT_PUBLIC_API_URL=your_api_url
   MOVIE_OF_THE_NIGHT_API_KEY=your_motn_api_key
   ```

4. Run the development servers:
   ```bash
   # Newsletter system (Port 2355)
   npm run dev

   # Watch platform (Port 2356)
   cd cinesolve-watch && npm run dev
   ```

## 📁 Project Structure

```
.
├── src/                      # Newsletter system
│   ├── pages/               # Next.js pages
│   ├── components/          # React components
│   ├── lib/                 # Utility functions
│   ├── config/             # Configuration
│   └── types/              # TypeScript types
│
└── cinesolve-watch/        # CineSolve Watch platform
    └── app/                # Next.js 13+ app directory
```

## 🔄 Workflow

1. Content is managed in Notion
2. Newsletter system fetches and formats content
3. Previews are generated using React Email
4. Newsletters are sent via Listmonk
5. Users can subscribe through CineSolve Watch
6. Streaming sources are fetched from Movie of the Night API

## 🙏 Acknowledgments

- [Movie of the Night](https://movieofthenight.com/) - For their excellent API providing streaming availability data
- [Notion](https://notion.so) - For their powerful content management system
- [Listmonk](https://listmonk.app/) - For their open-source newsletter management system
- [React Email](https://react.email/) - For their modern email template system

## 📝 License

GNU Affero General Public License (AGPL) - This project is free software with a strong copyleft license, ensuring that derivatives of this software remain free and open source.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
