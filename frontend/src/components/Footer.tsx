import React from 'react';
import { Link } from 'react-router-dom';
import Logo from './uhakika/Logo';

const Footer = () => {
  return (
    <footer className="mt-auto bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800">
      <div className="container mx-auto px-4 py-3 max-w-7xl">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
          {/* Brand */}
          <Link to="/" aria-label="Uhakika, accueil">
            <span className="dark:hidden"><Logo /></span>
            <span className="hidden dark:inline"><Logo onDark /></span>
          </Link>
          
          {/* Links */}
          <div className="flex items-center gap-3 text-xs">
            <Link 
              to="/products" 
              className="text-gray-500 dark:text-gray-400 hover:text-basalte dark:hover:text-white transition-colors"
            >
              Produits
            </Link>
            <span className="text-gray-300 dark:text-gray-600">•</span>
            <Link 
              to="/products/new" 
              className="text-gray-500 dark:text-gray-400 hover:text-basalte dark:hover:text-white transition-colors"
            >
              Vendre
            </Link>
            <span className="text-gray-300 dark:text-gray-600">•</span>
            <a 
              href="mailto:contact@wenze.cd" 
              className="text-gray-500 dark:text-gray-400 hover:text-basalte dark:hover:text-white transition-colors"
            >
              Contact
            </a>
          </div>

          {/* Copyright */}
          <p className="text-xs text-gray-400 dark:text-gray-500">
            © {new Date().getFullYear()} Uhakika
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;