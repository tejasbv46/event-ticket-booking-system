import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { SearchEventsParams } from '../types/models';

interface SearchFilterBarProps {
  onSearch: (params: SearchEventsParams) => void;
  onReset: () => void;
  loading?: boolean;
}

const CATEGORIES = ['concert', 'comedy', 'party', 'conference', 'sports', 'theatre', 'workshop'];

export function SearchFilterBar({ onSearch, onReset, loading = false }: SearchFilterBarProps) {
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params: SearchEventsParams = {};
    if (name.trim()) params.name = name.trim();
    if (venue.trim()) params.venue = venue.trim();
    if (category) params.category = category;
    if (startDate) params.startDate = new Date(`${startDate}T00:00:00`).toISOString();
    if (endDate) params.endDate = new Date(`${endDate}T23:59:59`).toISOString();
    if (minPrice !== '') params.minPrice = Number(minPrice);
    if (maxPrice !== '') params.maxPrice = Number(maxPrice);

    onSearch(params);
  };

  const handleClear = () => {
    setName('');
    setVenue('');
    setCategory('');
    setStartDate('');
    setEndDate('');
    setMinPrice('');
    setMaxPrice('');
    onReset();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[#E7E2DA] bg-white p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex-1 min-w-0">
          <label htmlFor="search-name" className="sr-only">
            Search by event name
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              id="search-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Search by event name..."
              className="w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] py-2.5 pl-9 pr-3 text-sm text-[#141416] placeholder:text-[#8A837A] focus:border-[#141416] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/20"
            />
          </div>
        </div>

        <div className="w-full lg:w-48">
          <label htmlFor="search-venue" className="sr-only">
            Filter by venue
          </label>
          <input
            id="search-venue"
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Venue..."
            className="w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141416] placeholder:text-[#8A837A] focus:border-[#141416] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/20"
          />
        </div>

        <div className="w-full lg:w-44">
          <label htmlFor="search-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="search-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/20"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CFC4] bg-white px-3 py-2.5 text-sm font-medium text-[#141416] hover:border-[#141416] whitespace-nowrap"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 lg:flex-none rounded-lg bg-[#C83E2B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#AE3221] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            Search
          </button>
          <button
            type="button"
            onClick={handleClear}
            title="Reset filters"
            aria-label="Reset filters"
            className="rounded-lg border border-[#D6CFC4] bg-white p-2.5 text-[#57534E] hover:border-[#141416] shrink-0"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showFilters ? (
        <div className="grid grid-cols-1 gap-3 border-t border-[#F0ECE4] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-start-date"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              From Date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="filter-end-date"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              To Date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="filter-min-price"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              Min Price (₹)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min={0}
              step="0.01"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="filter-max-price"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              Max Price (₹)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min={0}
              step="0.01"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="5000"
              className="w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      ) : null}
    </form>
  );
}
