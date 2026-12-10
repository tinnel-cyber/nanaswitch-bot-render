import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { InventoryProduct } from '../../../types';
import { formatCFA, playValidationBeep, playTapBeep } from '../../../utils/audio';
import { 
  Search, 
  Camera, 
  Barcode, 
  X, 
  Plus, 
  Package, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle,
  Zap
} from 'lucide-react';
import { PosColorTheme } from '../theme';

interface PosSearchBarProps {
  inventory: InventoryProduct[];
  onSelectProduct: (product: InventoryProduct) => void;
  onOpenSelfieScanner: () => void;
  isSelfieScannerOpen: boolean;
  isPhysicalScannerListening?: boolean;
  posColorTheme?: PosColorTheme;
}

export const PosSearchBar: React.FC<PosSearchBarProps> = ({
  inventory,
  onSelectProduct,
  onOpenSelfieScanner,
  isSelfieScannerOpen,
  isPhysicalScannerListening = true,
  posColorTheme = 'royal-white',
}) => {
  const isRoyal = posColorTheme === 'royal-white';
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 300ms debounce to keep search silky-smooth on low-end mobile devices
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Close dropdown when clicked outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Filtered matching items in stock using debounced query
  const matches = useMemo(() => {
    const q = (debouncedQuery || query).trim().toLowerCase();
    if (!q) return [];

    return inventory.filter((prod) => {
      const matchName = (prod?.name || '').toLowerCase().includes(q);
      const matchBarcode = prod.barcode ? prod.barcode.toLowerCase().includes(q) : false;
      const matchId = prod.id.toLowerCase().includes(q);
      const matchCat = prod.category?.toLowerCase().includes(q);
      const matchKeywords = prod.keywords?.some((k) => k.toLowerCase().includes(q));

      return matchName || matchBarcode || matchId || matchCat || matchKeywords;
    }).slice(0, 8); // top 8 results
  }, [inventory, debouncedQuery, query]);

  const handleItemClick = (product: InventoryProduct) => {
    playValidationBeep();
    onSelectProduct(product);
    setQuery('');
    setIsOpen(false);
  };

  const handleClear = () => {
    playTapBeep();
    setQuery('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full z-30 px-3 py-1.5 border-b transition-colors ${
        isRoyal
          ? 'bg-[#FAF8F4] border-[#E4DFD3]'
          : 'bg-[#10244C] border-blue-500/30'
      }`}
    >
      <div className="flex items-center gap-2">
        {/* Input Bar */}
        <div className="relative flex-1 flex items-center">
          <div className="absolute left-3 pointer-events-none flex items-center">
            <Search className={`w-4 h-4 ${isRoyal ? 'text-[#2353C6]' : 'text-amber-400'}`} />
          </div>

          <input
            ref={inputRef}
            id="input-pos-product-search"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => {
              if (query.trim()) setIsOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const q = query.trim().toLowerCase();
                if (!q) return;
                const exactMatch = inventory.find(
                  (p) =>
                    (p.barcode && p.barcode.toLowerCase() === q) ||
                    p.id.toLowerCase() === q ||
                    (p?.name || '').toLowerCase() === q
                );
                const target = exactMatch || matches[0];
                if (target) {
                  handleItemClick(target);
                }
              }
            }}
            placeholder="🔍 Rechercher un article (Nom, Code-barres, ID)..."
            className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs sm:text-sm font-medium outline-none transition-all ${
              isRoyal
                ? 'bg-[#FDFCFA] focus:bg-[#FFFFFF] text-[#132A57] placeholder-[#6A83B5] border-[#DFD9CB] focus:border-[#2353C6] focus:ring-2 focus:ring-blue-500/15'
                : 'bg-[#19366E] hover:bg-[#1E3F7F] focus:bg-[#21458A] text-white placeholder-blue-200/70 border-blue-400/40 focus:border-blue-300 focus:ring-2 focus:ring-blue-400/25'
            }`}
          />

          {query && (
            <button
              id="btn-clear-pos-search"
              type="button"
              onClick={handleClear}
              className={`absolute right-2.5 p-1 rounded-full transition-colors cursor-pointer ${
                isRoyal
                  ? 'text-[#4E699E] hover:text-[#2353C6] hover:bg-[#EFECE4]'
                  : 'text-blue-200 hover:text-white hover:bg-blue-800/80'
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Bouton Caméra Selfie Continue (Scan direct/puissant) */}
        <button
          id="btn-pos-selfie-cam"
          type="button"
          onClick={() => {
            playTapBeep();
            onOpenSelfieScanner();
          }}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl font-bold text-xs border shadow-xs transition-all cursor-pointer active:scale-95 shrink-0 ${
            isSelfieScannerOpen
              ? 'bg-amber-500 text-[#10244C] border-amber-400 shadow-amber-500/20 animate-pulse ring-2 ring-amber-400/40'
              : isRoyal
              ? 'bg-[#2353C6] hover:bg-[#1C44A8] text-white border-[#2353C6] shadow-xs'
              : 'bg-gradient-to-r from-[#1D4ED8] to-[#19366E] hover:from-[#2563EB] hover:to-[#1E40AF] text-amber-200 border-amber-400/40'
          }`}
          title="Ouvrir la caméra selfie continue pour scanner les articles à la volée"
        >
          <Camera className={`w-4 h-4 shrink-0 ${isSelfieScannerOpen ? 'text-[#10244C]' : isRoyal ? 'text-white' : 'text-amber-300'}`} />
          <span className="hidden xs:inline">Scan Selfie</span>
        </button>

        {/* Badge Douchette USB / Bluetooth Listening */}
        <div
          className={`hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-xl border text-[10px] shrink-0 ${
            isRoyal
              ? 'bg-white border-blue-200 text-[#1D4ED8]'
              : 'bg-[#19366E] border-blue-400/40 text-blue-100'
          }`}
          title="Lecteur de code-barres USB ou Bluetooth actif : scannez directement avec la douchette"
        >
          <Barcode className={`w-3.5 h-3.5 ${isRoyal ? 'text-emerald-600' : 'text-emerald-400'}`} />
          <span className={`font-mono font-bold ${isRoyal ? 'text-emerald-700' : 'text-emerald-300'}`}>Douchette OK</span>
        </div>
      </div>

      {/* Dynamic Dropdown for Real-time Search */}
      {isOpen && query.trim().length > 0 && (
        <div
          id="dropdown-pos-search-results"
          className={`absolute left-3 right-3 top-full mt-1.5 border rounded-2xl shadow-2xl backdrop-blur-xl max-h-72 overflow-y-auto divide-y z-50 animate-in fade-in slide-in-from-top-2 duration-150 ${
            isRoyal
              ? 'bg-white border-blue-200 text-[#17347A] divide-blue-100'
              : 'bg-[#132A57] border-blue-400/40 text-[#F0F7FF] divide-blue-500/25'
          }`}
        >
          {matches.length === 0 ? (
            <div className="p-4 text-center">
              <p className={`text-xs ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200'}`}>Aucun article trouvé pour « {query} »</p>
              <p className={`text-[11px] mt-1 ${isRoyal ? 'text-[#1D4ED8]' : 'text-amber-300'}`}>
                Scannez son code-barres ou créez-le dans la section Stock
              </p>
            </div>
          ) : (
            matches.map((item) => (
              <button
                key={item.id}
                id={`btn-search-item-${item.id}`}
                type="button"
                onClick={() => handleItemClick(item)}
                className={`w-full p-2.5 flex items-center justify-between gap-3 text-left transition-colors group cursor-pointer ${
                  isRoyal
                    ? 'hover:bg-[#F4F1EA] active:bg-blue-100'
                    : 'hover:bg-[#19366E] active:bg-[#21458A]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* Photo or Initials */}
                  <div
                    className={`w-10 h-10 rounded-xl border shrink-0 overflow-hidden flex items-center justify-center ${
                      isRoyal ? 'bg-[#F4F1EA] border-blue-200' : 'bg-[#19366E] border-blue-400/40'
                    }`}
                  >
                    {(() => {
                      const itemImg = item.photoUrl || (item as any).imageUrl || (item as any).image;
                      return itemImg ? (
                        <img
                          src={itemImg}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          crossOrigin="anonymous"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <Package className="w-5 h-5 text-blue-500" />
                      );
                    })()}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className={`font-bold text-xs sm:text-sm truncate transition-colors ${isRoyal ? 'text-[#17347A] group-hover:text-[#1D4ED8]' : 'text-white group-hover:text-amber-300'}`}>
                        {item.name}
                      </span>
                      {item.category && (
                        <span className={`text-[9px] px-1.5 py-0.2 rounded font-medium shrink-0 ${isRoyal ? 'bg-blue-100 text-[#1D4ED8]' : 'bg-[#10244C] text-blue-200'}`}>
                          {item.category}
                        </span>
                      )}
                    </div>
                    <div className={`flex items-center gap-2 text-[10px] mt-0.5 font-mono ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200/80'}`}>
                      <span>ID: {item.id}</span>
                      {item.barcode && (
                        <span className={`flex items-center gap-0.5 ${isRoyal ? 'text-amber-600' : 'text-amber-300'}`}>
                          <Barcode className="w-2.5 h-2.5" />
                          {item.barcode}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Price, Stock and Quick Add Button */}
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right">
                    <div className={`font-black text-xs sm:text-sm font-mono ${isRoyal ? 'text-[#1D4ED8]' : 'text-blue-200'}`}>
                      {formatCFA(item.sellingPrice)}
                    </div>
                    <div
                      className={`text-[10px] font-bold ${
                        item.stock < 5 ? 'text-rose-500' : isRoyal ? 'text-emerald-600' : 'text-emerald-300'
                      }`}
                    >
                      {item.stock} en stock
                    </div>
                  </div>

                  <div className="w-7 h-7 rounded-lg bg-blue-600/20 group-hover:bg-blue-600 text-blue-600 group-hover:text-white border border-blue-500/40 flex items-center justify-center transition-colors">
                    <Plus className="w-4 h-4" />
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default PosSearchBar;
