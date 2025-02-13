'use client';

import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Turnstile } from '@marsidev/react-turnstile';

export default function SubscribePage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Hardcoded site key
  const siteKey = '0x4AAAAAAA8fnHcxUCrQ1mgR';

  console.log('Debug - Turnstile site key:', siteKey); // Debug log

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData(e.currentTarget);
      logger.info('Submitting form with Turnstile token:', {
        hasToken: formData.has('cf-turnstile-response'),
        tokenLength: formData.get('cf-turnstile-response')?.toString().length
      });

      const response = await fetch('/api/subscribe', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to subscribe');
      }

      setSuccess(true);
    } catch (error) {
      logger.error('Subscription failed:', { error });
      setError('Failed to subscribe. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTurnstileSuccess = useCallback((token: string) => {
    console.log('Turnstile validation successful:', { tokenLength: token.length });
    setToken(token);
    setTurnstileError(null);
  }, []);

  const handleTurnstileError = useCallback(() => {
    console.error('Turnstile error occurred');
    setTurnstileError('Failed to load CAPTCHA. Please try refreshing the page.');
    setToken(null);
  }, []);

  const handleTurnstileLoad = useCallback(() => {
    console.log('Turnstile widget loaded and ready');
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    console.log('Turnstile token expired - requesting new token');
    setToken(null);
  }, []);

  const handleBeforeInteractive = useCallback(() => {
    console.log('Turnstile entering interactive mode');
  }, []);

  const handleAfterInteractive = useCallback(() => {
    console.log('Turnstile completed interactive mode');
  }, []);

  if (!siteKey) {
    console.error('Turnstile site key is not configured');
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 flex items-center justify-center">
        <div className="bg-white/80 backdrop-blur-lg rounded-2xl p-8 shadow-xl border border-orange-100">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Configuration Error</h1>
          <p className="text-gray-600">The subscription form is temporarily unavailable. Please try again later.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 text-gray-900 py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="grid md:grid-cols-2 gap-8">
          {/* Subscription Form */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-white/80 backdrop-blur-lg rounded-2xl p-8 shadow-xl border border-orange-100"
          >
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold mb-2 text-gray-900">Join CineSolve</h1>
              <p className="text-gray-600">Get several times a month, movie/TV reviews and recommendations directly in your inbox.</p>
            </div>

            <form 
              method="post" 
              action="https://listmonk.battercloud.cc/subscription/form"
              className="space-y-6"
              onSubmit={handleSubmit}
            >
              <input type="hidden" name="nonce" />
              
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                  Email address
                </label>
                <input
                  type="email"
                  name="email"
                  id="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-white border border-orange-200 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
                  Name (optional)
                </label>
                <input
                  type="text"
                  name="name"
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-white border border-orange-200 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  placeholder="Darth Vader"
                />
              </div>

              <div className="flex items-center">
                <input
                  id="2bcff"
                  type="checkbox"
                  name="l"
                  defaultChecked
                  value="2bcff54d-b7cf-4431-bdbf-0a5d7e0fb8ad"
                  className="h-4 w-4 rounded border-orange-300 text-orange-500 focus:ring-orange-500"
                />
                <label htmlFor="2bcff" className="ml-2 block text-sm text-gray-700">
                  CineSolve Newsletter
                </label>
              </div>

              <div className="flex flex-col items-center space-y-2">
                <Turnstile
                  siteKey={siteKey}
                  options={{
                    appearance: 'always',
                    retryInterval: 8000,
                    responseField: true,
                    responseFieldName: 'cf-turnstile-response',
                    tabIndex: 0,
                  }}
                  onSuccess={(token) => {
                    logger.info('Turnstile validation successful', { tokenLength: token.length });
                  }}
                  onError={(error) => {
                    logger.error('Turnstile error:', { error });
                  }}
                  onExpire={() => {
                    logger.info('Turnstile token expired, requesting new one');
                  }}
                  onBeforeInteractive={() => {
                    logger.info('Turnstile widget about to become interactive');
                  }}
                  onAfterInteractive={() => {
                    logger.info('Turnstile widget is now interactive');
                  }}
                />
                {turnstileError && (
                  <p className="text-sm text-red-600">{turnstileError}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !token}
                className={`w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-orange-600 hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 transition-all ${
                  (isSubmitting || !token) ? 'opacity-75 cursor-not-allowed' : ''
                }`}
              >
                {isSubmitting ? (
                  <span className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Subscribing...
                  </span>
                ) : (
                  'Subscribe'
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-gray-600">
              By subscribing, you agree to receive movie/TV reviews and recommendations.
              <br />
              You can unsubscribe at any time.
            </p>
          </motion.div>

          {/* Newsletter Archive Preview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="bg-gradient-to-br from-orange-50 to-rose-100 backdrop-blur-lg rounded-2xl p-8 shadow-xl border border-orange-200 flex flex-col justify-center"
          >
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold mb-2 text-gray-900">Our previous newsletters</h2>
              <p className="text-gray-600">No popcorn required (but highly recommended) 🍿</p>
            </div>

            <div className="space-y-6">
              <div className="bg-white/90 rounded-xl p-6 shadow-md border border-orange-100">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Your Weekly Feature Presentation:</h3>
                <ul className="space-y-3">
                  <li className="flex items-center text-gray-700">
                    <svg className="h-5 w-5 mr-3 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Reviews that don't just say "It was good" (we promise)
                  </li>
                  <li className="flex items-center text-gray-700">
                    <svg className="h-5 w-5 mr-3 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Movie recommendations better than your Netflix algorithm
                  </li>
                  <li className="flex items-center text-gray-700">
                    <svg className="h-5 w-5 mr-3 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Streaming links so you can stop asking "Where can I watch this?"
                  </li>
                  <li className="flex items-center text-gray-700">
                    <svg className="h-5 w-5 mr-3 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Zero spoilers (we're not that kind of villain)
                  </li>
                </ul>
              </div>

              <Link 
                href="/newsletters"
                className="group block bg-white/90 hover:bg-white p-4 rounded-xl border border-orange-100 transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg"
              >
                <div className="flex items-center justify-center space-x-3">
                  <svg 
                    xmlns="http://www.w3.org/2000/svg" 
                    className="h-6 w-6 text-orange-600 group-hover:text-orange-700 transition-colors" 
                    fill="none" 
                    viewBox="0 0 24 24" 
                    stroke="currentColor"
                  >
                    <path 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      strokeWidth={2} 
                      d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9.5a2.5 2.5 0 00-2.5-2.5H15" 
                    />
                  </svg>
                  <span className="text-orange-600 group-hover:text-orange-700 font-medium transition-colors">
                    Sneak Preview: Past Newsletters
                  </span>
                  <svg 
                    xmlns="http://www.w3.org/2000/svg" 
                    className="h-5 w-5 text-orange-600 group-hover:text-orange-700 group-hover:translate-x-1 transition-all" 
                    fill="none" 
                    viewBox="0 0 24 24" 
                    stroke="currentColor"
                  >
                    <path 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      strokeWidth={2} 
                      d="M9 5l7 7-7 7" 
                    />
                  </svg>
                </div>
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
} 