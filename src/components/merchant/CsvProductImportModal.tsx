import React, { useState, useRef, useMemo } from 'react';
import { Product, Variant, Merchant } from '../../types';
import { INITIAL_CATEGORIES } from '../../mockData';
import {
  FileSpreadsheet,
  UploadCloud,
  FileUp,
  Download,
  CheckCircle2,
  AlertTriangle,
  X,
  FileText,
  Sparkles,
  RefreshCw,
  Trash2,
  HelpCircle,
  Check,
  Edit3,
  Layers,
  ArrowRight,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ParsedProductRow {
  id: string;
  nameEn: string;
  nameAm: string;
  category: string;
  brand: string;
  price: number;
  lowStockThreshold: number;
  sku: string;
  variantName: string;
  stockOnHand: number;
  image: string;
  descEn: string;
  descAm: string;
  condition: 'SEALED' | 'BRAND_NEW' | 'OPEN_BOX' | 'CERTIFIED_REFURBISHED';
  warrantyMonths: number;
  specs?: {
    ram?: string;
    cpu?: string;
    gpu?: string;
    storage?: string;
    display?: string;
    battery?: string;
    os?: string;
  };
  errors: string[];
  selected: boolean;
}

interface CsvProductImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentMerchant: Merchant;
  onAddProduct: (p: Product) => void;
  onAddAuditLog: (actor: string, action: string, details: string, severity: 'INFO' | 'WARNING' | 'CRITICAL') => void;
  language: 'en' | 'am';
  onSuccessImport?: (importedCount: number) => void;
}

// Robust CSV Parser
function parseCSV(text: string): string[][] {
  // Strip BOM if present
  const cleanText = text.replace(/^\uFEFF/, '');
  const lines: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let insideQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentVal += '"';
        i++; // skip escaped quote
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentVal.trim());
      currentVal = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentVal.trim());
      if (currentRow.some(cell => cell.length > 0)) {
        lines.push(currentRow);
      }
      currentRow = [];
      currentVal = '';
    } else {
      currentVal += char;
    }
  }

  if (currentVal.length > 0 || currentRow.length > 0) {
    currentRow.push(currentVal.trim());
    if (currentRow.some(cell => cell.length > 0)) {
      lines.push(currentRow);
    }
  }

  return lines;
}

export default function CsvProductImportModal({
  isOpen,
  onClose,
  currentMerchant,
  onAddProduct,
  onAddAuditLog,
  language,
  onSuccessImport
}: CsvProductImportModalProps) {
  const [inputMode, setInputMode] = useState<'FILE' | 'PASTE'>('FILE');
  const [rawPasteText, setRawPasteText] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedProductRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ALL' | 'VALID' | 'ERRORS'>('ALL');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sample CSV Download Generator for Real Tech Products (MVP 1 Ready)
  const handleDownloadSampleCSV = () => {
    const headers = 'Name (EN),Name (AM),Category,Brand,Base Price (ETB),Low Stock Threshold,SKU,Variant Name,Stock On Hand,Condition,Warranty Months,Image URL,Description (EN),Description (AM),RAM,CPU,Storage,Display\n';
    const sampleRows = [
      `"Apple MacBook Pro 16\\" M3 Max","አፕል ማክቡክ ፕሮ 16\\" M3 Max","computers","Apple",185000,2,"MBP16-M3M-SLV","Silver 36GB / 1TB SSD",5,"SEALED",24,"https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80","Flagship Apple Silicon M3 Max laptop with 16.2 Liquid Retina XDR display, 36GB unified memory, and 1TB high-speed SSD.","ከፍተኛ ብቃት ያለው አፕል ማክቡክ ፕሮ በM3 Max ቺፕ፣ 36ጂቢ ራም፣ 1ቲቢ ኤስኤስዲ እና 16.2 ኢንች ሊኩዊድ ሬቲና ስክሪን።","36GB Unified","Apple M3 Max 14-Core","1TB PCIe SSD","16.2 Liquid Retina XDR"`,
      `"Apple MacBook Pro 16\\" M3 Max","አፕል ማክቡክ ፕሮ 16\\" M3 Max","computers","Apple",187500,2,"MBP16-M3M-SPC","Space Black 36GB / 1TB SSD",4,"SEALED",24,"https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80","Flagship Apple Silicon M3 Max laptop with 16.2 Liquid Retina XDR display, 36GB unified memory, and 1TB high-speed SSD.","ከፍተኛ ብቃት ያለው አፕል ማክቡክ ፕሮ በM3 Max ቺፕ፣ 36ጂቢ ራም፣ 1ቲቢ ኤስኤስዲ እና 16.2 ኢንች ሊኩዊድ ሬቲና ስክሪን።","36GB Unified","Apple M3 Max 14-Core","1TB PCIe SSD","16.2 Liquid Retina XDR"`,
      `"Samsung Galaxy S24 Ultra - 512GB","ሳምሰንግ ጋላክሲ S24 አልትራ 512GB","mobiles","Samsung",95000,3,"S24U-TIT-BLK","Titanium Black 512GB",8,"SEALED",24,"https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=600&q=80","Premium titanium flagship smartphone with Galaxy AI capabilities, 200MP quad camera system, and Snapdragon 8 Gen 3.","ፕሪሚየም የቲታኒየም ስማርት ስልክ ከጋላክሲ AI፣ 200MP ካሜራ፣ ኤስ-ፔን እና ስናፕድራገን 8 ጄን 3 ፕሮሰሰር ጋር።","12GB LPDDR5X","Snapdragon 8 Gen 3","512GB UFS 4.0","6.8 Dynamic AMOLED 2X"`,
      `"Sony WF-1000XM5 Noise Cancelling Earbuds","ሶኒ WF-1000XM5 ገመድ አልባ ማዳመጫ","headphones","Sony",16500,4,"SNY-XM5-BLK","Matte Black",12,"BRAND_NEW",12,"https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=600&q=80","Industry-leading noise cancelling wireless earbuds with spatial audio and crystal-clear call quality.","ምርጥ የድምጽ መከላከያ (Active Noise Cancellation) ያለው ሶኒ ገመድ አልባ ማዳመጫ ከፍተኛ የድምፅ ጥራት ያለው።","N/A","Integrated V2 Processor","N/A","N/A"`,
      `"Apple Watch Ultra 2 GPS + Cellular","አፕል ዎች አልትራ 2 ስማርት ሰዓት","smartwatches","Apple",68000,3,"AWU2-49-TIT","49mm Titanium Case",6,"SEALED",24,"https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?auto=format&fit=crop&w=600&q=80","Rugged aerospace titanium adventure smartwatch with dual-frequency precision GPS and 36-hour battery life.","ለስፖርትና ጀብዱ የተሰራ ጠንካራ የቲታኒየም ስማርት ሰዓት ከትክክለኛ ጂፒኤስ እና ረጅም ባትሪ ቆይታ ጋር።","N/A","Apple S9 SiP","64GB","49mm Sapphire OLED"`,
      `"SteelSeries Arctis Nova Pro Wireless","ስቲልሲሪስ አርክቲክስ ኖቫ ፕሮ ገመድ አልባ ማዳመጫ","gaming","SteelSeries",19500,4,"SS-ANP-BLK","Charcoal Black",10,"SEALED",12,"https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=600&q=80","Premium high-fidelity wireless gaming headset with active noise cancellation and hot-swappable dual battery system.","ምርጥ ጥራት ያለው የጌሚንግ ማዳመጫ ከግርግር መከላከያ እና ተለዋዋጭ ባትሪዎች ጋር።","N/A","High-Res Neodymium Drivers","N/A","OLED Base Station"`
    ].join('\n');

    const blob = new Blob([headers + sampleRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Kasma_Tech_Product_Import_Template_${currentMerchant.storeName.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Map Header Names to Column Indexes
  const buildHeaderMap = (headerRow: string[]) => {
    const map: Record<string, number> = {};
    headerRow.forEach((col, idx) => {
      const normalized = col.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (normalized.includes('nameen') || normalized === 'name' || normalized.includes('titleen') || normalized === 'productname' || normalized === 'product') {
        map['nameEn'] = idx;
      } else if (normalized.includes('nameam') || normalized.includes('titleam') || normalized.includes('amharic')) {
        map['nameAm'] = idx;
      } else if (normalized.includes('category') || normalized === 'cat' || normalized === 'type') {
        map['category'] = idx;
      } else if (normalized.includes('brand') || normalized === 'artisan' || normalized === 'vendor' || normalized === 'manufacturer') {
        map['brand'] = idx;
      } else if (normalized.includes('price') || normalized.includes('etb') || normalized === 'unitprice') {
        map['price'] = idx;
      } else if (normalized.includes('threshold') || normalized.includes('minstock') || normalized.includes('lowstock')) {
        map['lowStockThreshold'] = idx;
      } else if (normalized.includes('sku') || normalized.includes('skucode')) {
        map['sku'] = idx;
      } else if (normalized.includes('variant') || normalized.includes('option') || normalized.includes('size') || normalized.includes('color')) {
        map['variantName'] = idx;
      } else if (normalized.includes('stock') || normalized.includes('onhand') || normalized.includes('qty') || normalized.includes('inventory') || normalized.includes('quantity')) {
        map['stockOnHand'] = idx;
      } else if (normalized.includes('condition') || normalized.includes('grade') || normalized.includes('state')) {
        map['condition'] = idx;
      } else if (normalized.includes('warranty') || normalized.includes('guarantee')) {
        map['warrantyMonths'] = idx;
      } else if (normalized.includes('image') || normalized.includes('photo') || normalized.includes('picture') || normalized.includes('url')) {
        map['image'] = idx;
      } else if (normalized.includes('descen') || normalized === 'description' || normalized.includes('desc')) {
        map['descEn'] = idx;
      } else if (normalized.includes('descam') || normalized.includes('descriptionam') || normalized.includes('amharicdesc')) {
        map['descAm'] = idx;
      } else if (normalized === 'ram' || normalized === 'memory') {
        map['ram'] = idx;
      } else if (normalized === 'cpu' || normalized === 'processor') {
        map['cpu'] = idx;
      } else if (normalized === 'storage' || normalized === 'disk' || normalized === 'ssd') {
        map['storage'] = idx;
      } else if (normalized === 'display' || normalized === 'screen') {
        map['display'] = idx;
      } else if (normalized === 'gpu' || normalized === 'graphics') {
        map['gpu'] = idx;
      } else if (normalized === 'battery') {
        map['battery'] = idx;
      } else if (normalized === 'os') {
        map['os'] = idx;
      }
    });
    return map;
  };

  // Process CSV String Data
  const processCSVData = (csvText: string) => {
    setIsParsing(true);
    setTimeout(() => {
      try {
        const rows = parseCSV(csvText);
        if (rows.length < 2) {
          alert(language === 'en' ? 'CSV file must contain a header row and at least one product row.' : 'የCSV ፋይሉ ቢያንስ አንድ የምርት መረጃ ማካተት አለበት።');
          setIsParsing(false);
          return;
        }

        const headerRow = rows[0];
        const headerMap = buildHeaderMap(headerRow);
        const dataRows = rows.slice(1);

        const parsed: ParsedProductRow[] = dataRows.map((row, index) => {
          const getVal = (key: string) => (headerMap[key] !== undefined ? row[headerMap[key]] || '' : '');

          const rawNameEn = getVal('nameEn') || `Imported Tech Product #${index + 1}`;
          const rawNameAm = getVal('nameAm') || rawNameEn;
          
          // Match against valid tech categories
          const validCatIds = INITIAL_CATEGORIES.map(c => c.id);
          const rawCatInput = getVal('category').toLowerCase().trim();
          let rawCategory = 'computers';
          if (validCatIds.includes(rawCatInput)) {
            rawCategory = rawCatInput;
          } else {
            const foundCat = INITIAL_CATEGORIES.find(c => 
              c.nameEn.toLowerCase().includes(rawCatInput) || 
              c.id.includes(rawCatInput) ||
              rawCatInput.includes(c.id)
            );
            if (foundCat) rawCategory = foundCat.id;
          }

          const rawBrand = getVal('brand') || currentMerchant.storeName;
          const rawPrice = parseFloat(getVal('price')) || 0;
          const rawThreshold = parseInt(getVal('lowStockThreshold'), 10) || 3;
          const rawSku = getVal('sku').trim().toUpperCase() || `SKU-${Date.now().toString().slice(-4)}-${index + 1}`;
          const rawVariantName = getVal('variantName') || 'Standard Spec';
          const rawStock = parseInt(getVal('stockOnHand'), 10) || 10;
          
          const rawConditionInput = getVal('condition').toUpperCase().trim();
          let rawCondition: ParsedProductRow['condition'] = 'SEALED';
          if (['SEALED', 'BRAND_NEW', 'OPEN_BOX', 'CERTIFIED_REFURBISHED'].includes(rawConditionInput)) {
            rawCondition = rawConditionInput as any;
          }

          const rawWarranty = parseInt(getVal('warrantyMonths'), 10) || 12;
          const rawRam = getVal('ram');
          const rawCpu = getVal('cpu');
          const rawStorage = getVal('storage');
          const rawDisplay = getVal('display');
          const rawGpu = getVal('gpu');
          const rawBattery = getVal('battery');
          const rawOs = getVal('os');

          const hasSpecs = !!(rawRam || rawCpu || rawStorage || rawDisplay || rawGpu || rawBattery || rawOs);
          const specs = hasSpecs ? {
            ...(rawRam && rawRam !== 'N/A' ? { ram: rawRam } : {}),
            ...(rawCpu && rawCpu !== 'N/A' ? { cpu: rawCpu } : {}),
            ...(rawStorage && rawStorage !== 'N/A' ? { storage: rawStorage } : {}),
            ...(rawDisplay && rawDisplay !== 'N/A' ? { display: rawDisplay } : {}),
            ...(rawGpu && rawGpu !== 'N/A' ? { gpu: rawGpu } : {}),
            ...(rawBattery && rawBattery !== 'N/A' ? { battery: rawBattery } : {}),
            ...(rawOs && rawOs !== 'N/A' ? { os: rawOs } : {})
          } : undefined;

          const rawImage = getVal('image') || 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80';
          const rawDescEn = getVal('descEn') || 'Authentic tech product imported via CSV batch upload.';
          const rawDescAm = getVal('descAm') || 'በCSV ተመዝግቦ ገቢ የተደረገ ትክክለኛ የቴክኖሎጂ ምርት።';

          const errors: string[] = [];
          if (!rawNameEn || rawNameEn.trim().length === 0) {
            errors.push('Missing English Title');
          }
          if (isNaN(rawPrice) || rawPrice <= 0) {
            errors.push('Invalid Price (> 0 required)');
          }
          if (isNaN(rawStock) || rawStock < 0) {
            errors.push('Invalid Stock On Hand');
          }
          if (!rawSku || rawSku.trim().length === 0) {
            errors.push('Missing SKU');
          }

          return {
            id: `csv-row-${Date.now()}-${index}`,
            nameEn: rawNameEn,
            nameAm: rawNameAm,
            category: rawCategory,
            brand: rawBrand,
            price: rawPrice,
            lowStockThreshold: rawThreshold,
            sku: rawSku,
            variantName: rawVariantName,
            stockOnHand: rawStock,
            image: rawImage,
            descEn: rawDescEn,
            descAm: rawDescAm,
            condition: rawCondition,
            warrantyMonths: rawWarranty,
            specs,
            errors,
            selected: errors.length === 0
          };
        });

        setParsedRows(parsed);
      } catch (err: any) {
        alert(`Failed to parse CSV: ${err.message}`);
      } finally {
        setIsParsing(false);
      }
    }, 100);
  };

  // Handle File Selection or Drop
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        processCSVData(content);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setFileName(file.name);
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) {
          processCSVData(content);
        }
      };
      reader.readAsText(file);
    }
  };

  const handlePasteProcess = () => {
    if (!rawPasteText.trim()) return;
    setFileName('Pasted CSV Data');
    processCSVData(rawPasteText);
  };

  // Editable Row Updates
  const handleUpdateParsedRow = (id: string, field: keyof ParsedProductRow, val: any) => {
    setParsedRows(prev =>
      prev.map(row => {
        if (row.id !== id) return row;
        const updated = { ...row, [field]: val };

        // Re-evaluate errors
        const errors: string[] = [];
        if (!updated.nameEn || updated.nameEn.trim().length === 0) errors.push('Missing English Title');
        if (isNaN(updated.price) || updated.price <= 0) errors.push('Invalid Price (> 0 required)');
        if (isNaN(updated.stockOnHand) || updated.stockOnHand < 0) errors.push('Invalid Stock On Hand');
        if (!updated.sku || updated.sku.trim().length === 0) errors.push('Missing SKU');

        updated.errors = errors;
        if (errors.length === 0 && !updated.selected) {
          updated.selected = true;
        }
        return updated;
      })
    );
  };

  const handleDeleteParsedRow = (id: string) => {
    setParsedRows(prev => prev.filter(r => r.id !== id));
  };

  const handleToggleSelectRow = (id: string) => {
    setParsedRows(prev =>
      prev.map(r => (r.id === id ? { ...r, selected: !r.selected } : r))
    );
  };

  const handleToggleSelectAllRows = () => {
    const validRows = parsedRows.filter(r => r.errors.length === 0);
    const allValidSelected = validRows.every(r => r.selected);

    setParsedRows(prev =>
      prev.map(r => (r.errors.length === 0 ? { ...r, selected: !allValidSelected } : r))
    );
  };

  // Filtered views for table tab
  const displayRows = useMemo(() => {
    if (activeTab === 'VALID') return parsedRows.filter(r => r.errors.length === 0);
    if (activeTab === 'ERRORS') return parsedRows.filter(r => r.errors.length > 0);
    return parsedRows;
  }, [parsedRows, activeTab]);

  const totalValidCount = parsedRows.filter(r => r.errors.length === 0).length;
  const totalErrorCount = parsedRows.filter(r => r.errors.length > 0).length;
  const selectedToImportCount = parsedRows.filter(r => r.selected && r.errors.length === 0).length;

  // Execute Final Batch Import
  const handleExecuteImport = () => {
    const rowsToImport = parsedRows.filter(r => r.selected && r.errors.length === 0);
    if (rowsToImport.length === 0) return;

    setIsImporting(true);

    // Grouping by Product Name + Category to combine multi-variant rows if present
    const productGroups: Record<string, ParsedProductRow[]> = {};
    rowsToImport.forEach(row => {
      const groupKey = `${row.nameEn.toLowerCase().trim()}_${row.category}`;
      if (!productGroups[groupKey]) {
        productGroups[groupKey] = [];
      }
      productGroups[groupKey].push(row);
    });

    let importedCount = 0;
    Object.values(productGroups).forEach((group, idx) => {
      const mainRow = group[0];
      const variants: Variant[] = group.map((item, vIdx) => ({
        sku: item.sku,
        name: item.variantName || `Option ${vIdx + 1}`,
        priceOffset: vIdx === 0 ? 0 : item.price - mainRow.price,
        onHand: item.stockOnHand,
        reserved: 0
      }));

      const condition = mainRow.condition || 'SEALED';
      const conditionTextEn = condition === 'SEALED' ? 'Factory Sealed' : condition === 'BRAND_NEW' ? 'Brand New' : condition === 'OPEN_BOX' ? 'Open Box' : 'Certified Refurbished';
      const conditionTextAm = condition === 'SEALED' ? 'በፋብሪካው የታሸገ' : condition === 'BRAND_NEW' ? 'አዲስ' : condition === 'OPEN_BOX' ? 'ክፍት ሳጥን' : 'የታደሰ';
      const warrantyMonths = mainRow.warrantyMonths || 12;

      const newProduct: Product = {
        id: `p-csv-${Date.now()}-${idx}`,
        nameEn: mainRow.nameEn,
        nameAm: mainRow.nameAm || mainRow.nameEn,
        descriptionEn: mainRow.descEn || 'Imported via CSV batch upload.',
        descriptionAm: mainRow.descAm || 'በCSV የተመዘገበ ምርት።',
        price: mainRow.price,
        category: mainRow.category,
        brand: mainRow.brand || currentMerchant.storeName,
        image: mainRow.image,
        variants,
        status: 'PENDING_APPROVAL',
        lowStockThreshold: mainRow.lowStockThreshold,
        merchantId: currentMerchant.id,
        merchantName: currentMerchant.storeName,
        condition,
        conditionTextEn,
        conditionTextAm,
        warrantyMonths,
        warrantyTextEn: `${warrantyMonths} Months Official Warranty`,
        warrantyTextAm: `የ${warrantyMonths} ወራት ኦፊሴላዊ ዋስትና`,
        specs: mainRow.specs,
        createdAt: new Date().toISOString().split('T')[0]
      };

      onAddProduct(newProduct);
      importedCount++;
    });

    // Log Audit Action
    onAddAuditLog(
      `${currentMerchant.storeName} (Merchant)`,
      'BULK_CSV_PRODUCT_IMPORT',
      `Imported ${importedCount} products (${rowsToImport.length} total SKUs) via CSV file batch upload (${fileName || 'custom.csv'}).`,
      'INFO'
    );

    setTimeout(() => {
      setIsImporting(false);
      if (onSuccessImport) {
        onSuccessImport(importedCount);
      }
      onClose();
    }, 600);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          className="bg-white dark:bg-[#10192D] border border-gray-200 dark:border-slate-800/90 rounded-3xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-200 dark:border-slate-800/90 flex justify-between items-center bg-gray-50/50 dark:bg-[#10192D]/80">
            <div className="flex items-center gap-3">
              <span className="p-2.5 bg-[#0052FF]/10 text-[#0052FF] rounded-2xl">
                <FileSpreadsheet className="w-6 h-6" />
              </span>
              <div>
                <h3 className="text-lg font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
                  <span>{language === 'en' ? 'Batch Product CSV Import' : 'የእቃ መረጃ በCSV መመዝገቢያ'}</span>
                  <span className="bg-blue-100 dark:bg-blue-950/50 text-[#0052FF] dark:text-blue-400 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-900">
                    Bulk Upload
                  </span>
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  {language === 'en'
                    ? 'Upload multiple products and variants at once via CSV spreadsheet'
                    : 'ብዙ ምርቶችን በአንድ ጊዜ በኤክሴል/CSV ፋይል ያስገቡ'}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded-xl hover:bg-gray-100 dark:hover:bg-[#16223A] transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="p-6 overflow-y-auto flex-1 space-y-6">
            
            {/* Step 1: File Upload / Drag Drop & Download Template */}
            {parsedRows.length === 0 ? (
              <div className="space-y-5">
                
                {/* Template Download Banner */}
                <div className="bg-gradient-to-r from-blue-50 via-indigo-50/40 to-amber-50/30 dark:from-zinc-850 dark:via-zinc-850 dark:to-zinc-800 border border-blue-100 dark:border-slate-800/90 p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 rounded-xl">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-gray-900 dark:text-white">
                        {language === 'en' ? 'Need a CSV Template?' : 'የመመዝገቢያ የCSV ናሙና ይፈልጋሉ?'}
                      </h4>
                      <p className="text-[11px] text-gray-500 dark:text-slate-400">
                        {language === 'en'
                          ? 'Download our official Kasma Tech CSV template with real electronics, laptops, phones, specs, and warranty fields.'
                          : 'የኤሌክትሮኒክስ፣ ላፕቶፕ፣ ሞባይል እና የቴክኒካል ዝርዝር የያዘውን ይፋዊ የካስማ CSV አብነት ያውርዱ'}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={handleDownloadSampleCSV}
                    className="px-4 py-2 bg-white dark:bg-[#16223A] hover:bg-gray-50 dark:hover:bg-[#1E2D4A] text-gray-900 dark:text-white border border-gray-200 dark:border-slate-700/80 text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-2 shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#0052FF]" />
                    <span>{language === 'en' ? 'Download Sample CSV' : 'ናሙና CSV ያውርዱ'}</span>
                  </button>
                </div>

                {/* Import Mode Switcher */}
                <div className="flex bg-gray-100 dark:bg-[#16223A] p-1 rounded-xl w-fit border border-gray-200 dark:border-slate-700/80">
                  <button
                    onClick={() => setInputMode('FILE')}
                    className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      inputMode === 'FILE'
                        ? 'bg-white dark:bg-[#1E2D4A] text-[#0052FF] dark:text-white shadow-xs'
                        : 'text-gray-500 hover:text-gray-900 dark:hover:text-slate-300'
                    }`}
                  >
                    {language === 'en' ? 'Upload CSV File' : 'የCSV ፋይል ስቀል'}
                  </button>
                  <button
                    onClick={() => setInputMode('PASTE')}
                    className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      inputMode === 'PASTE'
                        ? 'bg-white dark:bg-[#1E2D4A] text-[#0052FF] dark:text-white shadow-xs'
                        : 'text-gray-500 hover:text-gray-900 dark:hover:text-slate-300'
                    }`}
                  >
                    {language === 'en' ? 'Paste Raw CSV Text' : 'ጽሁፍ ለጥፍ'}
                  </button>
                </div>

                {/* Upload Zone */}
                {inputMode === 'FILE' ? (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-gray-300 dark:border-slate-700/80 hover:border-[#0052FF] dark:hover:border-blue-500 bg-gray-50/50 dark:bg-[#142038]/20 rounded-3xl p-10 text-center transition-all cursor-pointer group space-y-3"
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept=".csv,text/csv"
                      className="hidden"
                    />
                    <div className="w-14 h-14 bg-blue-50 dark:bg-blue-950/40 text-[#0052FF] dark:text-blue-400 rounded-2xl mx-auto flex items-center justify-center group-hover:scale-110 transition-transform">
                      <UploadCloud className="w-7 h-7" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-gray-900 dark:text-white">
                        {language === 'en' ? 'Click to browse or drag & drop CSV file here' : 'የCSV ፋይሉን ለማስገባት እዚህ ይጫኑ ወይም ይጎትቱ'}
                      </h4>
                      <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">
                        Supports standard .csv format with headers: Name, Price, SKU, Stock, Category, Brand
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <textarea
                      rows={8}
                      value={rawPasteText}
                      onChange={(e) => setRawPasteText(e.target.value)}
                      placeholder={`Name (EN),Name (AM),Category,Brand,Base Price (ETB),Low Stock Threshold,SKU,Variant Name,Stock On Hand,Image URL,Description (EN),Description (AM)\n"Product Name","የምርት ስም","traditional","Brand",1000,5,"SKU-100","Standard",10,"https://...","Desc EN","Desc AM"`}
                      className="w-full border border-gray-200 dark:border-slate-700/80 bg-gray-50/50 dark:bg-[#142038]/20 rounded-2xl p-4 text-xs font-mono text-gray-850 dark:text-slate-200 focus:outline-none focus:border-[#0052FF]"
                    />
                    <button
                      onClick={handlePasteProcess}
                      disabled={!rawPasteText.trim()}
                      className="px-5 py-2.5 bg-[#0052FF] hover:bg-blue-600 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>{language === 'en' ? 'Parse Pasted CSV Data' : 'መረጃውን አስራ'}</span>
                    </button>
                  </div>
                )}

              </div>
            ) : (
              /* Step 2: Interactive Validation & Preview Grid */
              <div className="space-y-4">
                
                {/* Stats Summary & Filters */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gray-50 dark:bg-[#142038]/40 border border-slate-200 dark:border-slate-800/90 p-4 rounded-2xl">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-black text-gray-900 dark:text-white">
                      {language === 'en' ? 'Parsed CSV File:' : 'የተሰራው ፋይል:'}
                    </span>
                    <span className="text-xs font-mono font-bold text-[#0052FF] bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-900">
                      {fileName}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex bg-gray-200/60 dark:bg-[#16223A] p-1 rounded-xl text-xs font-bold">
                      <button
                        onClick={() => setActiveTab('ALL')}
                        className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                          activeTab === 'ALL' ? 'bg-white dark:bg-[#1E2D4A] text-gray-900 dark:text-white shadow-xs' : 'text-gray-500'
                        }`}
                      >
                        All ({parsedRows.length})
                      </button>
                      <button
                        onClick={() => setActiveTab('VALID')}
                        className={`px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                          activeTab === 'VALID' ? 'bg-white dark:bg-[#1E2D4A] text-emerald-600 dark:text-emerald-400 shadow-xs' : 'text-gray-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Valid ({totalValidCount})
                      </button>
                      <button
                        onClick={() => setActiveTab('ERRORS')}
                        className={`px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                          activeTab === 'ERRORS' ? 'bg-white dark:bg-[#1E2D4A] text-rose-600 dark:text-rose-400 shadow-xs' : 'text-gray-500'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Errors ({totalErrorCount})
                      </button>
                    </div>

                    <button
                      onClick={() => {
                        setParsedRows([]);
                        setFileName(null);
                      }}
                      className="px-3 py-1.5 text-xs text-gray-500 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-slate-700/80 rounded-xl transition-all cursor-pointer flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{language === 'en' ? 'Re-upload' : 'እንደገና ጫን'}</span>
                    </button>
                  </div>
                </div>

                {/* Preview Table */}
                <div className="border border-gray-200 dark:border-slate-800/90 rounded-2xl overflow-hidden shadow-xs max-h-[380px] overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-gray-100 dark:bg-[#142038] text-gray-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px] z-10 border-b border-gray-200 dark:border-slate-700/80">
                      <tr>
                        <th className="p-3 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={parsedRows.length > 0 && parsedRows.filter(r => r.errors.length === 0).every(r => r.selected)}
                            onChange={handleToggleSelectAllRows}
                            className="w-4 h-4 rounded border-gray-300 dark:border-slate-700/80 text-[#0052FF]"
                          />
                        </th>
                        <th className="p-3">{language === 'en' ? 'Status' : 'ሁኔታ'}</th>
                        <th className="p-3">{language === 'en' ? 'Product Name (EN / AM)' : 'የምርት ስም'}</th>
                        <th className="p-3">{language === 'en' ? 'Category' : 'ምድብ'}</th>
                        <th className="p-3">{language === 'en' ? 'Price (ETB)' : 'ዋጋ'}</th>
                        <th className="p-3">{language === 'en' ? 'SKU' : 'SKU'}</th>
                        <th className="p-3">{language === 'en' ? 'Stock On Hand' : 'ክምችት'}</th>
                        <th className="p-3 text-right">{language === 'en' ? 'Actions' : 'ድርጊት'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/90">
                      {displayRows.map((row) => {
                        const hasErrors = row.errors.length > 0;
                        const isEditing = editingRowId === row.id;

                        return (
                          <tr
                            key={row.id}
                            className={`transition-colors ${
                              hasErrors
                                ? 'bg-rose-50/30 dark:bg-rose-950/10'
                                : row.selected
                                ? 'bg-blue-50/20 dark:bg-blue-950/10'
                                : ''
                            }`}
                          >
                            <td className="p-3 text-center">
                              <input
                                type="checkbox"
                                disabled={hasErrors}
                                checked={row.selected && !hasErrors}
                                onChange={() => handleToggleSelectRow(row.id)}
                                className="w-4 h-4 rounded border-gray-300 dark:border-slate-700/80 text-[#0052FF] cursor-pointer disabled:opacity-40"
                              />
                            </td>

                            <td className="p-3">
                              {hasErrors ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-950/50 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-900">
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>{row.errors[0]}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-900">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Valid</span>
                                </span>
                              )}
                            </td>

                            <td className="p-3 font-semibold text-gray-900 dark:text-white">
                              {isEditing ? (
                                <div className="space-y-1">
                                  <input
                                    type="text"
                                    value={row.nameEn}
                                    onChange={(e) => handleUpdateParsedRow(row.id, 'nameEn', e.target.value)}
                                    className="w-full border border-gray-300 dark:border-slate-700/80 rounded px-2 py-1 text-xs"
                                    placeholder="English Title"
                                  />
                                  <input
                                    type="text"
                                    value={row.nameAm}
                                    onChange={(e) => handleUpdateParsedRow(row.id, 'nameAm', e.target.value)}
                                    className="w-full border border-gray-300 dark:border-slate-700/80 rounded px-2 py-1 text-xs"
                                    placeholder="Amharic Title"
                                  />
                                </div>
                              ) : (
                                <div>
                                  <p>{row.nameEn}</p>
                                  <p className="text-[10px] text-gray-400 font-normal">{row.nameAm}</p>
                                </div>
                              )}
                            </td>

                            <td className="p-3 text-gray-600 dark:text-slate-300 capitalize font-medium">
                              {isEditing ? (
                                <select
                                  value={row.category}
                                  onChange={(e) => handleUpdateParsedRow(row.id, 'category', e.target.value)}
                                  className="border border-gray-300 dark:border-slate-700/80 rounded px-2 py-1 text-xs bg-white dark:bg-[#16223A]"
                                >
                                  {INITIAL_CATEGORIES.map(cat => (
                                    <option key={cat.id} value={cat.id}>{language === 'en' ? cat.nameEn : cat.nameAm}</option>
                                  ))}
                                </select>
                              ) : (
                                row.category
                              )}
                            </td>

                            <td className="p-3 font-mono font-bold text-gray-900 dark:text-white">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={row.price}
                                  onChange={(e) => handleUpdateParsedRow(row.id, 'price', parseFloat(e.target.value) || 0)}
                                  className="w-20 border border-gray-300 dark:border-slate-700/80 rounded px-2 py-1 text-xs"
                                />
                              ) : (
                                `${row.price.toLocaleString()} ETB`
                              )}
                            </td>

                            <td className="p-3 font-mono text-[11px] text-gray-500 dark:text-slate-400">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={row.sku}
                                  onChange={(e) => handleUpdateParsedRow(row.id, 'sku', e.target.value)}
                                  className="w-24 border border-gray-300 dark:border-slate-700/80 rounded px-2 py-1 text-xs"
                                />
                              ) : (
                                row.sku
                              )}
                            </td>

                            <td className="p-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={row.stockOnHand}
                                  onChange={(e) => handleUpdateParsedRow(row.id, 'stockOnHand', parseInt(e.target.value, 10) || 0)}
                                  className="w-16 border border-gray-300 dark:border-slate-700/80 rounded px-2 py-1 text-xs"
                                />
                              ) : (
                                `${row.stockOnHand} units`
                              )}
                            </td>

                            <td className="p-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => setEditingRowId(isEditing ? null : row.id)}
                                  className="p-1.5 text-gray-400 hover:text-gray-800 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-[#16223A] transition-all cursor-pointer"
                                  title="Edit row"
                                >
                                  {isEditing ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Edit3 className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  onClick={() => handleDeleteParsedRow(row.id)}
                                  className="p-1.5 text-gray-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer"
                                  title="Delete row"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

              </div>
            )}

          </div>

          {/* Footer Bar */}
          <div className="p-6 border-t border-slate-200 dark:border-slate-800/90 bg-gray-50/80 dark:bg-[#10192D] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-gray-500 dark:text-slate-400 font-medium">
              {parsedRows.length > 0 ? (
                <span>
                  Ready to import <strong className="text-gray-900 dark:text-white">{selectedToImportCount}</strong> out of {parsedRows.length} catalog items.
                </span>
              ) : (
                <span>{language === 'en' ? 'Select or drop a CSV file to begin parsing.' : 'ለመጀመር የCSV ፋይል ይምረጡ'}</span>
              )}
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                onClick={onClose}
                className="flex-1 sm:flex-initial px-5 py-2.5 border border-gray-200 dark:border-slate-700/80 hover:bg-gray-100 dark:hover:bg-[#16223A] text-gray-700 dark:text-slate-300 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
              >
                {language === 'en' ? 'Cancel' : 'ሰርዝ'}
              </button>

              {parsedRows.length > 0 && (
                <button
                  onClick={handleExecuteImport}
                  disabled={selectedToImportCount === 0 || isImporting}
                  className="flex-1 sm:flex-initial px-6 py-2.5 bg-[#0052FF] hover:bg-blue-600 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isImporting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Importing...</span>
                    </>
                  ) : (
                    <>
                      <FileUp className="w-4 h-4" />
                      <span>{language === 'en' ? `Import ${selectedToImportCount} Products` : `${selectedToImportCount} ምርቶችን አስገባ`}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

        </motion.div>
      </div>
    </AnimatePresence>
  );
}
