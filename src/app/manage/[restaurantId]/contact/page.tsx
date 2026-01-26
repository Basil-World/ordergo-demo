"use client";

import { Phone, User } from "lucide-react";

export default function ContactPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Contact</h1>

      <div className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-lg">
            <span className="text-white font-bold text-xl">B</span>
          </div>
          <div>
            <h2 className="text-xl font-bold text-orange-600 dark:text-orange-400">be.tech</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">Software Development</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-white/10 flex items-center justify-center">
              <User className="h-5 w-5 text-orange-500" />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Developer</p>
              <p className="font-medium text-gray-900 dark:text-white">Muhammed Basil</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-white/10 flex items-center justify-center">
              <Phone className="h-5 w-5 text-orange-500" />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Phone</p>
              <p className="font-medium text-gray-900 dark:text-white">8129149078</p>
            </div>
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-gray-400 dark:text-gray-500 pt-6">
        © 2025 be.tech
      </div>
    </div>
  );
}


