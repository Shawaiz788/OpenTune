export interface GenreCategory {
  id: string;
  title: string;
  color: string;
  gradient: [string, string];
  query: string;
  icon?: string;
}

export const GENRE_CATEGORIES: GenreCategory[] = [
  { id: 'pop', title: 'Pop', color: '#8D67AB', gradient: ['#8D67AB', '#523469'], query: 'Pop Hits 2026' },
  { id: 'hip-hop', title: 'Hip-Hop', color: '#BA5D07', gradient: ['#BA5D07', '#733700'], query: 'Hip Hop Rap Hits' },
  { id: 'rock', title: 'Rock', color: '#E91429', gradient: ['#E91429', '#8F0B18'], query: 'Classic and Modern Rock' },
  { id: 'indie', title: 'Indie & Alt', color: '#608108', gradient: ['#608108', '#384C04'], query: 'Indie Alternative Hits' },
  { id: 'dance-electronic', title: 'Dance & EDM', color: '#D84000', gradient: ['#D84000', '#7E2500'], query: 'EDM Electronic Dance' },
  { id: 'r-and-b', title: 'R&B & Soul', color: '#DC148C', gradient: ['#DC148C', '#850B54'], query: 'RnB Soul Hits' },
  { id: 'chill', title: 'Chill & Lofi', color: '#439B87', gradient: ['#439B87', '#255A4E'], query: 'Lofi Chill Beats' },
  { id: 'workout', title: 'Workout & Gym', color: '#777777', gradient: ['#777777', '#444444'], query: 'Gym Workout Motivation' },
  { id: 'focus', title: 'Deep Focus', color: '#503750', gradient: ['#503750', '#2E1F2E'], query: 'Deep Focus Study Music' },
  { id: 'party', title: 'Party Time', color: '#AF2896', gradient: ['#AF2896', '#651757'], query: 'Party Dance Hits' },
  { id: 'sleep', title: 'Sleep & Ambient', color: '#1E3264', gradient: ['#1E3264', '#0F1A34'], query: 'Sleep Ambient Sounds' },
  { id: 'gaming', title: 'Gaming Lounge', color: '#E8115B', gradient: ['#E8115B', '#8E0A37'], query: 'Gaming Beats Music' },
  { id: 'romance', title: 'Romance & Love', color: '#8C1932', gradient: ['#8C1932', '#4D0E1C'], query: 'Romantic Love Songs' },
  { id: 'jazz', title: 'Jazz Classics', color: '#148A08', gradient: ['#148A08', '#0C5305'], query: 'Jazz Classics Relaxing' },
  { id: 'classical', title: 'Classical Masters', color: '#7D4B32', gradient: ['#7D4B32', '#4D2E1F'], query: 'Classical Music Masterpieces' },
  { id: 'k-pop', title: 'K-Pop Universe', color: '#1E3264', gradient: ['#006450', '#003329'], query: 'K-Pop Top Hits' },
  { id: 'latin', title: 'Latin Fiesta', color: '#E1118C', gradient: ['#E1118C', '#7A094B'], query: 'Latin Reggaeton Hits' },
  { id: 'bollywood', title: 'Bollywood & Desi', color: '#B02897', gradient: ['#B02897', '#631655'], query: 'Bollywood Top Hits 2026' },
  { id: 'acoustic', title: 'Acoustic & Folk', color: '#8C67AB', gradient: ['#8C67AB', '#4A345C'], query: 'Acoustic Folk Covers' },
  { id: 'metal', title: 'Heavy Metal', color: '#505050', gradient: ['#505050', '#222222'], query: 'Heavy Metal Hits' },
];
