import { useState, useEffect } from 'react';
import GuessHero, { ContributionsBand } from './components/GuessHero';
import Stories from './components/Stories';
import RepoStats from './components/RepoStats';
import ContributeForm from './components/ContributeForm';
import About from './components/About';
import Footer from './components/Footer';

// The reading path: feel the gap, read the stories, join in.
// Project status lives on its own page at #/project.
export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (hash === '#/project') {
    return (
      <div className="min-h-screen bg-white">
        <div className="bg-blue-950 text-white px-4 py-4">
          <a href="#stories" className="max-w-6xl mx-auto block font-semibold hover:underline">&larr; Back to the stories</a>
        </div>
        <RepoStats />
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <GuessHero />
      <ContributionsBand />
      <main>
        <Stories />
        <ContributeForm />
        <About />
      </main>
      <Footer />
    </div>
  );
}
