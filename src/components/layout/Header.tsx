import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '@/context/AppContext';
import { Search, Command, X, Menu } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { currentUser, searchQuery, setSearchQuery, filteredTasks, filteredMilestones, tasks, milestones } = useApp();
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close results when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setShowResults(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    setShowResults(value.length > 0);
  };

  const clearSearch = () => {
    setSearchQuery('');
    setShowResults(false);
    inputRef.current?.focus();
  };

  if (!currentUser) return null;

  const hasResults = filteredTasks.length > 0 || filteredMilestones.length > 0;
  const totalResults = filteredTasks.length + filteredMilestones.length;

  return (
    <motion.header
      initial={{ y: -10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="h-14 sm:h-16 border-b border-border bg-background/80 backdrop-blur-xl flex items-center justify-between px-3 sm:px-6 relative z-20 gap-3"
    >
      {/* Mobile Menu Button */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden shrink-0"
        onClick={onMenuClick}
      >
        <Menu className="w-5 h-5" />
      </Button>

      {/* Search */}
      <div className="flex-1 max-w-md" ref={containerRef}>
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-foreground transition-colors" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={handleInputChange}
            onFocus={() => {
              setIsSearchFocused(true);
              if (searchQuery.length > 0) setShowResults(true);
            }}
            onBlur={() => setIsSearchFocused(false)}
            className={cn(
              'w-full h-9 sm:h-10 pl-9 sm:pl-10 pr-10 sm:pr-20 rounded-lg bg-secondary border border-transparent',
              'text-sm text-foreground placeholder:text-muted-foreground',
              'focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20',
              'transition-all'
            )}
          />
          <div className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
            {searchQuery && (
              <button
                onClick={clearSearch}
                className="p-0.5 rounded hover:bg-secondary-foreground/10 transition-colors"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            )}
            <div className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground">
              <Command className="w-3 h-3" />
              <span>K</span>
            </div>
          </div>

          {/* Search Results Dropdown */}
          <AnimatePresence>
            {showResults && searchQuery && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-lg shadow-xl overflow-hidden z-50"
              >
                {!hasResults ? (
                  <div className="p-4 text-center text-muted-foreground text-sm">
                    No results found for "{searchQuery}"
                  </div>
                ) : (
                  <div className="max-h-[60vh] sm:max-h-[400px] overflow-y-auto">
                    <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border">
                      {totalResults} result{totalResults !== 1 ? 's' : ''} found
                    </div>
                    
                    {filteredTasks.length > 0 && (
                      <div>
                        <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground bg-secondary/50">
                          Tasks ({filteredTasks.length})
                        </div>
                        {filteredTasks.slice(0, 5).map((task) => (
                          <div
                            key={task.id}
                            className="px-3 py-2 hover:bg-accent/50 cursor-pointer border-b border-border/50 last:border-0"
                            onClick={() => {
                              setShowResults(false);
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-medium truncate">{task.title}</span>
                              <Badge 
                                variant={
                                  task.status === 'done' ? 'done' : 
                                  task.status === 'in-progress' ? 'inProgress' : 'secondary'
                                }
                                className="shrink-0 text-xs"
                              >
                                {task.status}
                              </Badge>
                            </div>
                            {task.description && (
                              <p className="text-xs text-muted-foreground mt-1 truncate">
                                {task.description}
                              </p>
                            )}
                          </div>
                        ))}
                        {filteredTasks.length > 5 && (
                          <div className="px-3 py-2 text-xs text-muted-foreground">
                            +{filteredTasks.length - 5} more tasks
                          </div>
                        )}
                      </div>
                    )}

                    {filteredMilestones.length > 0 && (
                      <div>
                        <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground bg-secondary/50">
                          Milestones ({filteredMilestones.length})
                        </div>
                        {filteredMilestones.slice(0, 3).map((milestone) => (
                          <div
                            key={milestone.id}
                            className="px-3 py-2 hover:bg-accent/50 cursor-pointer border-b border-border/50 last:border-0"
                            onClick={() => {
                              setShowResults(false);
                            }}
                          >
                            <span className="text-sm font-medium">{milestone.title}</span>
                            {milestone.description && (
                              <p className="text-xs text-muted-foreground mt-1 truncate">
                                {milestone.description}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Right Side */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {/* User Avatar */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-primary to-[hsl(180_70%_45%)] flex items-center justify-center text-xs sm:text-sm font-medium text-primary-foreground">
            {currentUser.avatar}
          </div>
          <div className="hidden md:block">
            <p className="text-sm font-medium text-foreground">{currentUser.name}</p>
            <p className="text-xs text-muted-foreground">{currentUser.email}</p>
          </div>
        </div>
      </div>
    </motion.header>
  );
}
