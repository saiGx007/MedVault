import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import MedVaultLogo from '../components/MedVaultLogo';
import HeroVisitPlanner from '../components/landing/HeroVisitPlanner';
import InteractiveServicesShowcase from '../components/landing/InteractiveServicesShowcase';
import SpecialtiesExplorer from '../components/landing/SpecialtiesExplorer';
import RoleJourneySwitcher from '../components/landing/RoleJourneySwitcher';
import FaqAccordion from '../components/landing/FaqAccordion';

const CLINIC_IMG = '/src/assets/images/landing_clinic_consultation_1798001914682.jpg';

const NAV_LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'Specialties', href: '#specialties' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Questions', href: '#questions' },
];

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [heroOffset, setHeroOffset] = useState(0);
  const [activeNav, setActiveNav] = useState('');

  const destination = user ? `/${String(user.role).toLowerCase()}/dashboard` : '/login';
  const bookingDestination =
    user && String(user.role).toUpperCase() === 'PATIENT' ? '/patient/book' : destination;

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const updateScroll = () => {
      rafId = 0;
      const scrollTop = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setScrollProgress(Math.min(1, Math.max(0, scrollTop / maxScroll)));
      if (!reduced) {
        setHeroOffset(Math.min(28, scrollTop * 0.06));
      }

      // Highlight current section in navigation
      let current = '';
      for (const link of NAV_LINKS) {
        const el = document.querySelector(link.href);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160) {
            current = link.href;
          }
        }
      }
      setActiveNav(current);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleBook = () => {
    navigate(bookingDestination);
  };

  return (
    <div id="top" className="min-h-screen bg-white text-[#0f172a] scroll-smooth">
      {/* 3-Zone Header with Subtle Reading Progress Line */}
      <header className="sticky top-0 z-40 pt-safe bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <MedVaultLogo size={30} theme="light" wordmarkClass="text-lg" />
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600"
          >
            {NAV_LINKS.map((link) => {
              const isCurrent = activeNav === link.href;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'text-[#0f172a]'
                      : 'text-slate-600 hover:text-[#0f172a]'
                  }`}
                >
                  {link.label}
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="block absolute left-0 right-0 -bottom-0.5 h-[2px] bg-[#2563eb] rounded-full"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate(destination)}
              className="hidden sm:inline-flex items-center gap-2 px-5 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isAuthenticated ? 'Dashboard' : 'Sign in'}</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="md:hidden min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-[#0f172a] hover:bg-slate-100 cursor-pointer"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        {/* Scroll Progress Hairline */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-transparent overflow-hidden"
        >
          <div
            className="h-full w-full bg-[#2563eb] origin-left will-change-transform"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1 animate-view shadow-lg">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="flex items-center min-h-[44px] px-2 text-base font-medium text-slate-700 hover:text-[#0f172a] rounded-lg active:bg-slate-50"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                navigate(destination);
              }}
              className="w-full min-h-[48px] mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#2563eb] text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              <span>{isAuthenticated ? 'Open dashboard' : 'Sign in'}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        )}
      </header>

      <main>
        {/* Interactive Split Hero */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-16 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h1
                className="font-display font-bold tracking-[-0.03em] text-[#0f172a] leading-[1.08]"
                style={{ fontSize: 'clamp(2.05rem, 4.5vw, 3.85rem)' }}
              >
                Simple, private care for every visit.
              </h1>
              <p className="mt-4 sm:mt-5 text-[15px] sm:text-lg text-slate-600 leading-relaxed max-w-lg">
                Book open appointments with trusted specialists, keep medical records organized, and receive clear digital prescriptions right after your consultation.
              </p>

              <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
                <button
                  type="button"
                  onClick={handleBook}
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold rounded-xl sm:rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{isAuthenticated ? 'Open dashboard' : 'Book a visit'}</span>
                  <ArrowRight size={16} />
                </button>
                {!isAuthenticated && (
                  <Link
                    to="/register"
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center sm:justify-start text-sm font-medium text-slate-700 hover:text-[#2563eb] transition-colors whitespace-nowrap"
                  >
                    Create an account
                  </Link>
                )}
              </div>

              <div className="mt-10 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm text-slate-500">
                <span>Verified specialists</span>
                <span aria-hidden="true">·</span>
                <span>Patient-controlled records</span>
                <span aria-hidden="true">·</span>
                <span>Digital prescriptions</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroVisitPlanner
                onProceed={handleBook}
                isAuthenticated={isAuthenticated}
              />
            </div>
          </div>

          {/* Wide Editorial Clinic Image Band */}
          {!imgFailed && (
            <div className="relative mt-12 sm:mt-14 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-[16/9] sm:aspect-[21/9]">
              <img
                src={CLINIC_IMG}
                alt="Bright, welcoming clinic reception and waiting lounge"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="absolute inset-x-0 -top-[2%] w-full h-[118%] object-cover will-change-transform"
                style={{ transform: `translate3d(0, -${heroOffset}px, 0)` }}
              />
            </div>
          )}
        </section>

        {/* Interactive Services Explorer */}
        <InteractiveServicesShowcase />

        {/* Interactive Specialties Finder */}
        <SpecialtiesExplorer onBook={handleBook} isAuthenticated={isAuthenticated} />

        {/* Interactive Patient / Doctor Role Journey Switcher */}
        <RoleJourneySwitcher
          onJoin={() => navigate(isAuthenticated ? destination : '/register')}
          isAuthenticated={isAuthenticated}
        />

        {/* Interactive FAQ Accordion */}
        <FaqAccordion />

        {/* High-Contrast Closing Call to Action */}
        <section className="bg-[#0f172a] text-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 flex flex-col md:flex-row md:items-center justify-between gap-7 sm:gap-8">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white">
                Ready for a calmer clinic experience?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                Sign in to book appointments, access prescriptions, and manage who can view your health records.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 shrink-0 w-full md:w-auto">
              <button
                type="button"
                onClick={() => navigate(destination)}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold rounded-xl sm:rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{isAuthenticated ? 'Open dashboard' : 'Get started'}</span>
                <ArrowRight size={16} />
              </button>
              {!isAuthenticated && (
                <Link
                  to="/register"
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center px-5 py-3 text-sm font-medium text-slate-200 hover:text-white border border-slate-700 hover:border-slate-500 rounded-xl sm:rounded-lg transition-colors whitespace-nowrap"
                >
                  Create account
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white pb-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <MedVaultLogo size={26} theme="light" wordmarkClass="text-base" />
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="hover:text-[#0f172a] transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
            <Link to="/login" className="hover:text-[#0f172a] transition-colors whitespace-nowrap">
              Sign in
            </Link>
          </div>
          <p className="text-xs text-slate-500 whitespace-nowrap">
            © {new Date().getFullYear()} MedVault
          </p>
        </div>
      </footer>
    </div>
  );
}
