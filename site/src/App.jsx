import Hero from './components/Hero';
import Stories from './components/Stories';
import RepoStats from './components/RepoStats';
import ContributeForm from './components/ContributeForm';
import About from './components/About';
import Footer from './components/Footer';

export default function App() {
  return (
    <div className="min-h-screen bg-white">
      <Hero />
      <Stories />
      <RepoStats />
      <ContributeForm />
      <About />
      <Footer />
    </div>
  );
}
