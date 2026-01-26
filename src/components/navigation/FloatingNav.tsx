"use client";
import React, { JSX } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calendar } from "lucide-react";

export const FloatingNav = ({
  navItems,
  className,
}: {
  navItems: {
    name: string;
    link: string;
    icon?: JSX.Element;
  }[];
  className?: string;
}) => {
  const pathname = usePathname();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "fixed bottom-4 left-4 right-4 md:top-4 md:bottom-auto md:left-auto md:right-auto md:inset-x-0 mx-auto",
        "flex max-w-full md:max-w-fit justify-between md:justify-center items-center",
        "border border-gray-200 dark:border-white/[0.2] rounded-2xl md:rounded-full",
        "bg-white/95 dark:bg-black/95 backdrop-blur-md shadow-xl z-[5000]",
        "px-4 md:px-4 py-3 md:py-2 space-x-2 md:space-x-4",
        className
      )}
    >
        {navItems.map((navItem: any, idx: number) => {
          const isActive = pathname === navItem.link;
          return (
            <Link
              key={`link=${idx}`}
              href={navItem.link}
              className={cn(
                "relative flex flex-col md:flex-row items-center justify-center transition-all duration-300",
                "px-3 py-2 md:px-3 md:py-2 rounded-xl md:rounded-full min-w-[60px] md:min-w-auto",
                "space-y-1 md:space-y-0 md:space-x-1",
                isActive 
                  ? "text-white bg-emerald-600 shadow-md" 
                  : "text-neutral-600 hover:text-emerald-600 hover:bg-emerald-50 dark:text-neutral-50 dark:hover:text-neutral-300 dark:hover:bg-gray-800"
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute inset-0 bg-emerald-600 rounded-xl md:rounded-full"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                />
              )}
              <span className="relative z-10">{navItem.icon}</span>
              <span className="relative z-10 text-xs md:text-sm font-medium md:block">{navItem.name}</span>
            </Link>
          )
        })}
        <Link href="/booking" className="flex flex-col md:flex-row items-center justify-center transition-all duration-300 px-3 py-2 md:px-4 md:py-2 rounded-xl md:rounded-full min-w-[60px] md:min-w-auto space-y-1 md:space-y-0 md:space-x-1 border border-neutral-200 dark:border-white/[0.2] text-black dark:text-white hover:bg-gray-50 dark:hover:bg-gray-900">
          <Calendar className="w-5 h-5 md:hidden" />
          <span className="text-xs md:text-sm font-medium">Book</span>
        </Link>
      </motion.div>
  );
};