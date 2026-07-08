import { useState, useEffect, useRef } from 'react';
import { 
  ShoppingBag, 
  Check, 
  Truck, 
  AlertCircle, 
  Volume2, 
  VolumeX, 
  RefreshCw, 
  Clock, 
  Coins, 
  Copy, 
  MapPin, 
  Sparkles, 
  CheckCircle2, 
  User, 
  Phone, 
  Receipt,
  X,
  ExternalLink
} from 'lucide-react';

interface Customer {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

interface Payment {
  paymentType: string;
  mealCard: string | null;
  onDelivery: string | null;
}

interface Address {
  firstName: string;
  lastName: string;
  company: string;
  address1: string;
  address2: string;
  city: string;
  cityCode: number;
  cityId: number;
  district: string;
  districtId: number;
  neighborhoodId: number;
  neighborhood: string;
  apartmentNumber: string;
  floor: string;
  doorNumber: string;
  addressDescription: string;
  postalCode: string;
  countryCode: string;
  latitude: string;
  longitude: string;
  phone: string;
}

interface ItemDetails {
  packageItemId: string;
  lineItemId: number;
  isCancelled: boolean;
  coupon: any;
  promotions: any[];
}

interface OrderLine {
  price: number;
  unitSellingPrice: number;
  items: ItemDetails[];
  productId: number;
  name: string;
  description: string;
  isClaimRateExceeded: boolean;
  modifierProducts: any[];
  extraIngredients: any[];
  removedIngredients: any[];
}

interface Order {
  id: string;
  supplierId: number;
  storeId: number;
  orderCode: string;
  storePickupSelected: boolean;
  deliveryType: string;
  packageCreationDate: number;
  packageModificationDate: number;
  preparationTime: number;
  orderId: string;
  orderNumber: string;
  totalPrice: number;
  callCenterPhone: string;
  customer: Customer;
  payment: Payment;
  address: Address;
  packageStatus: string;
  lines: OrderLine[];
  customerNote: string | null;
  lastModifiedDate: number;
  isCourierNearby: boolean;
  cancelInfo: any;
  eta: string;
  testPackage: boolean;
  pickupEtaState: string;
  estimatedPickupTimeMin: number;
  estimatedPickupTimeMax: number;
  coupon: any;
  promotions: any;
  userInformation: {
    appName: string;
  };
}

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface Store {
  name: string;
  supplierId: string;
  storeId: string;
  token: string;
  agentName: string;
  executorUser: string;
  isActive: boolean;
  isDefault: boolean;
}

function App() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'active' | 'history' | 'reviews' | 'settings'>('active');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [countdown, setCountdown] = useState(30);
  const [toasts, setToasts] = useState<Toast[]>([]);
  
  // Reviews states
  const [reviews, setReviews] = useState<any[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [replyTexts, setReplyTexts] = useState<{[key: string]: string}>({});

  // Stores & settings states
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [storeErrors, setStoreErrors] = useState<{ storeName: string; message: string }[]>([]);

  // Form states for new store
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreSupplierId, setNewStoreSupplierId] = useState('');
  const [newStoreStoreId, setNewStoreStoreId] = useState('');
  const [newStoreApiKey, setNewStoreApiKey] = useState('');
  const [newStoreApiSecret, setNewStoreApiSecret] = useState('');
  const [newStoreToken, setNewStoreToken] = useState('');
  const [newStoreAgentName, setNewStoreAgentName] = useState('');
  const [newStoreExecutorUser, setNewStoreExecutorUser] = useState('');
  const [addingStore, setAddingStore] = useState(false);

  // Auto-generate Basic Token from API Key and Secret
  useEffect(() => {
    if (newStoreApiKey && newStoreApiSecret) {
      try {
        const generated = btoa(`${newStoreApiKey}:${newStoreApiSecret}`);
        setNewStoreToken(generated);
      } catch (e) {
        console.error("Token generation failed:", e);
      }
    }
  }, [newStoreApiKey, newStoreApiSecret]);

  // Refs for tracking orders and timer
  const seenOrderIds = useRef<Set<string>>(new Set());
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialLoad = useRef(true);

  // Play ascending synthesizer bell chime
  const playChime = () => {
    if (!audioEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const playTone = (freq: number, startTime: number, duration: number) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.2, startTime);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };

      const now = audioCtx.currentTime;
      playTone(523.25, now, 0.3); // C5
      playTone(659.25, now + 0.12, 0.3); // E5
      playTone(783.99, now + 0.24, 0.5); // G5
    } catch (e) {
      console.error("Audio synthesiser failed:", e);
    }
  };

  // Toast notification helper
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Fetch orders from proxy API
  const fetchOrders = async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const res = await fetch('/api/orders');
      if (!res.ok) {
        throw new Error(`API error: ${res.status}`);
      }
      const data = await res.json();
      
      const fetchedOrders: Order[] = data.content || [];
      const errors = data.errors || [];
      setOrders(fetchedOrders);
      setStoreErrors(errors);
      
      // Check for new orders
      const newOrders = fetchedOrders.filter(o => !seenOrderIds.current.has(o.id));
      
      if (newOrders.length > 0) {
        newOrders.forEach(o => seenOrderIds.current.add(o.id));
        if (!isInitialLoad.current) {
          playChime();
          showToast(`${newOrders.length} yeni sipariş alındı!`, 'success');
        }
      }
      
      if (isInitialLoad.current && fetchedOrders.length > 0) {
        fetchedOrders.forEach(o => seenOrderIds.current.add(o.id));
        isInitialLoad.current = false;
      }
      
      setLoading(false);
    } catch (err: any) {
      console.error(err);
      showToast(`Siparişler yüklenemedi: ${err.message}`, 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Fetch all stores
  const fetchStores = async () => {
    setLoadingStores(true);
    try {
      const res = await fetch('/api/stores');
      if (!res.ok) throw new Error(`Status: ${res.status}`);
      const data = await res.json();
      setStores(data);
    } catch (err: any) {
      console.error(err);
      showToast(`Mağazalar yüklenemedi: ${err.message}`, 'error');
    } finally {
      setLoadingStores(false);
    }
  };

  // Add a new store integration
  const handleAddStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName || !newStoreSupplierId || !newStoreStoreId || !newStoreToken || !newStoreAgentName || !newStoreExecutorUser) {
      showToast("Tüm alanları doldurmanız gerekmektedir.", "error");
      return;
    }
    setAddingStore(true);
    try {
      const res = await fetch('/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newStoreName,
          supplierId: newStoreSupplierId,
          storeId: newStoreStoreId,
          token: newStoreToken,
          agentName: newStoreAgentName,
          executorUser: newStoreExecutorUser
        })
      });
      if (!res.ok) {
        const errorText = await res.text();
        let errMsg = `Status: ${res.status}`;
        try {
          const errJson = JSON.parse(errorText);
          if (errJson.error) errMsg = errJson.error;
        } catch (e) {}
        throw new Error(errMsg);
      }
      showToast("Yeni mağaza başarıyla eklendi.", "success");
      setNewStoreName('');
      setNewStoreSupplierId('');
      setNewStoreStoreId('');
      setNewStoreToken('');
      setNewStoreAgentName('');
      setNewStoreExecutorUser('');
      fetchStores();
    } catch (err: any) {
      console.error(err);
      showToast(`Mağaza eklenemedi: ${err.message}`, "error");
    } finally {
      setAddingStore(false);
    }
  };

  // Toggle store active state
  const handleToggleStore = async (supplierId: string, currentActive: boolean) => {
    try {
      const res = await fetch(`/api/stores/${supplierId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !currentActive })
      });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || `Status: ${res.status}`);
      }
      showToast("Mağaza durumu güncellendi.", "success");
      fetchStores();
      fetchOrders();
    } catch (err: any) {
      console.error(err);
      showToast(`Durum güncellenemedi: ${err.message}`, "error");
    }
  };

  // Delete store integration
  const handleDeleteStore = async (supplierId: string) => {
    if (!confirm("Bu mağaza entegrasyonunu silmek istediğinize emin misiniz?")) return;
    try {
      const res = await fetch(`/api/stores/${supplierId}`, {
        method: 'DELETE'
      });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || `Status: ${res.status}`);
      }
      showToast("Mağaza entegrasyonu silindi.", "success");
      fetchStores();
      fetchOrders();
    } catch (err: any) {
      console.error(err);
      showToast(`Mağaza silinemedi: ${err.message}`, "error");
    }
  };

  // Initial Load & Auto Refresh Effect
  useEffect(() => {
    fetchOrders();
    fetchStores();

    // Start timer for countdown
    timerRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          fetchOrders(true);
          return 30; // Reset countdown
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [audioEnabled]);

  // Handle Order Accept (Confirmation)
  const handleAcceptOrder = async (packageId: string, supplierId: number) => {
    try {
      const res = await fetch(`/api/orders/${packageId}/accept?supplierId=${supplierId}`, { method: 'PUT' });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || `Status: ${res.status}`);
      }
      showToast("Sipariş onaylandı ve hazırlanmaya başlandı.", "success");
      fetchOrders();
    } catch (err: any) {
      console.error(err);
      showToast(`Sipariş onaylanamadı: ${err.message}`, "error");
    }
  };

  // Handle Order Prepare (Mutfakta Hazırlandı)
  const handlePrepareOrder = async (packageId: string) => {
    try {
      const res = await fetch(`/api/orders/${packageId}/prepare`, { method: 'PUT' });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || `Status: ${res.status}`);
      }
      showToast("Sipariş mutfakta hazırlandı olarak işaretlendi.", "success");
      fetchOrders();
    } catch (err: any) {
      console.error(err);
      showToast(`Sipariş hazırlandı durumuna alınamadı: ${err.message}`, "error");
    }
  };

  // Handle Order Shipped (manual-shipped)
  const handleShipOrder = async (packageId: string, supplierId: number) => {
    try {
      const res = await fetch(`/api/orders/${packageId}/shipped?supplierId=${supplierId}`, { method: 'PUT' });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || `Status: ${res.status}`);
      }
      showToast("Sipariş yola çıktı (kuryeye teslim edildi).", "success");
      fetchOrders();
    } catch (err: any) {
      console.error(err);
      showToast(`Sipariş yola çıkarılamadı: ${err.message}`, "error");
    }
  };

  // Handle Order Delivered (manual-delivered)
  const handleDeliverOrder = async (packageId: string, supplierId: number) => {
    try {
      const res = await fetch(`/api/orders/${packageId}/delivered?supplierId=${supplierId}`, { method: 'PUT' });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || `Status: ${res.status}`);
      }
      showToast("Sipariş başarıyla teslim edildi.", "success");
      fetchOrders();
    } catch (err: any) {
      console.error(err);
      showToast(`Sipariş teslim edilemedi: ${err.message}`, "error");
    }
  };

  // Fetch Restaurant Reviews
  const fetchReviews = async () => {
    setLoadingReviews(true);
    try {
      const res = await fetch('/api/reviews');
      if (!res.ok) throw new Error(`Status: ${res.status}`);
      const data = await res.json();
      if (data && data.content) {
        setReviews(data.content);
      }
    } catch (err: any) {
      console.error(err);
      showToast(`Yorumlar yüklenemedi: ${err.message}`, 'error');
    } finally {
      setLoadingReviews(false);
    }
  };

  // Submit Review Reply
  const handleReplySubmit = async (reviewId: string, supplierId: string, storeId: string) => {
    const text = replyTexts[reviewId];
    if (!text || !text.trim()) {
      showToast("Cevap metni boş olamaz.", "error");
      return;
    }

    try {
      const res = await fetch(`/api/reviews/${reviewId}/answer?supplierId=${supplierId}&storeId=${storeId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });

      if (!res.ok) {
        const errorText = await res.text();
        let errMsg = `Status: ${res.status}`;
        try {
          const errJson = JSON.parse(errorText);
          if (errJson.errors && errJson.errors[0] && errJson.errors[0].message) {
            errMsg = errJson.errors[0].message;
          }
        } catch (e) {}
        throw new Error(errMsg);
      }

      showToast("Yorum cevabı gönderildi ve onaya sunuldu.", "success");
      setReplyTexts(prev => ({ ...prev, [reviewId]: '' }));
      fetchReviews();
    } catch (err: any) {
      console.error(err);
      showToast(`Cevap gönderilemedi: ${err.message}`, 'error');
    }
  };

  // Fetch reviews when moving to reviews tab
  useEffect(() => {
    if (activeTab === 'reviews') {
      fetchReviews();
    }
  }, [activeTab]);

  // Copy to clipboard utility
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    showToast(`${label} kopyalandı!`, 'info');
  };

  // Filter orders by active/history tab
  // Active: Awaiting, Created, Picking, Preparing, Shipped, Invoiced, AwaitingApproval
  // History: Delivered, Cancelled, Rejected, Completed
  const activeStatuses = ['awaiting', 'created', 'picking', 'preparing', 'shipped', 'invoiced', 'awaitingapproval', 'new'];
  
  const filteredOrders = orders.filter(order => {
    const status = order.packageStatus?.toLowerCase() || '';
    const isActive = activeStatuses.includes(status);
    return activeTab === 'active' ? isActive : !isActive;
  });

  const activeCount = orders.filter(order => 
    activeStatuses.includes(order.packageStatus?.toLowerCase() || '')
  ).length;

  const historyCount = orders.length - activeCount;

  // Format timestamp to local time
  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  };

  // Format modification/creation delay in minutes
  const getMinutesAgo = (timestamp: number) => {
    const diffMs = Date.now() - timestamp;
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Az önce';
    return `${diffMins} dk önce`;
  };

  // Mask sensitive email addresses slightly
  const maskEmail = (email: string) => {
    if (!email) return '';
    const parts = email.split('@');
    if (parts[0].length <= 3) return email;
    return `${parts[0].substring(0, 3)}...@${parts[1]}`;
  };

  return (
    <div className="dashboard-container">
      {/* Sidebar Section */}
      <aside className="sidebar">
        <div>
          <div className="sidebar-header">
            <div className="logo-icon">T</div>
            <div className="logo-text">
              <h1>Trendyol Yemek</h1>
              <span>Panel Entegrasyonu</span>
            </div>
          </div>

          <div className="connection-card">
            <div className="connection-status">
              <span className="pulse-indicator" style={{ backgroundColor: storeErrors.length > 0 ? 'var(--color-warning)' : 'var(--color-success)' }}></span>
              {storeErrors.length > 0 ? 'Kısmi Bağlantı Hatası' : 'API Bağlantısı Aktif'}
            </div>
            <div className="connection-details" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <p><strong>Aktif Mağazalar:</strong> {stores.filter(s => s.isActive).length}</p>
              <div style={{ maxHeight: '100px', overflowY: 'auto', fontSize: '0.75rem', marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {stores.map(s => (
                  <div key={s.supplierId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '4px 6px', borderRadius: '4px' }}>
                    <span style={{ color: s.isActive ? 'var(--text-primary)' : 'var(--text-muted)', textDecoration: s.isActive ? 'none' : 'line-through', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '120px' }} title={s.name}>{s.name}</span>
                    <span style={{ fontSize: '0.6rem', color: 'var(--text-secondary)' }}>{s.supplierId}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-icon" style={{ backgroundColor: 'var(--color-trendyol-glow)', color: 'var(--color-trendyol)' }}>
                <ShoppingBag size={20} />
              </div>
              <div className="stat-info">
                <div className="stat-val">{activeCount}</div>
                <div className="stat-lbl">Aktif Siparişler</div>
              </div>
            </div>
            <div className="stat-item">
              <div className="stat-icon" style={{ backgroundColor: 'var(--color-success-bg)', color: 'var(--color-success)' }}>
                <CheckCircle2 size={20} />
              </div>
              <div className="stat-info">
                <div className="stat-val">
                  {orders.filter(o => o.packageStatus?.toLowerCase() === 'delivered').length}
                </div>
                <div className="stat-lbl">Bugün Teslim Edilen</div>
              </div>
            </div>
            <div className="stat-item">
              <div className="stat-icon" style={{ backgroundColor: 'var(--color-info-bg)', color: 'var(--color-info)' }}>
                <Coins size={20} />
              </div>
              <div className="stat-info">
                <div className="stat-val">
                  ₺{orders
                    .filter(o => o.packageStatus?.toLowerCase() === 'delivered')
                    .reduce((sum, o) => sum + o.totalPrice, 0)
                    .toLocaleString('tr-TR')}
                </div>
                <div className="stat-lbl">Ciro (Teslim Edilen)</div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '2rem' }}>
          Trendyol Go POS Integration v1.0
        </div>
      </aside>

      {/* Main Panel Content */}
      <main className="main-content">
        <header className="dashboard-header">
          <div className="dashboard-title">
            <h2>Sipariş Kontrol Paneli</h2>
            <p>Trendyol Yemek portalından anlık gelen paketler</p>
          </div>

          <div className="actions-bar">
            {/* Audio Notification Switch */}
            <button 
              className={`audio-toggle-btn ${!audioEnabled ? 'muted' : ''}`}
              onClick={() => {
                setAudioEnabled(!audioEnabled);
                showToast(audioEnabled ? "Sesli bildirimler kapatıldı" : "Sesli bildirimler açıldı", "info");
              }}
            >
              {audioEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              <span>{audioEnabled ? 'Ses Açık' : 'Sessiz'}</span>
            </button>

            {/* Auto refresh info and button */}
            <div className="refresh-indicator">
              <span className="refresh-bar-bg">
                <span 
                  className="refresh-bar-fill" 
                  style={{ width: `${(countdown / 30) * 100}%` }}
                ></span>
              </span>
              <span>{countdown}s</span>
              <button 
                onClick={() => {
                  if (activeTab === 'reviews') {
                    fetchReviews();
                    showToast("Yorum listesi güncellendi.", "info");
                  } else if (activeTab === 'settings') {
                    fetchStores();
                    showToast("Mağaza listesi güncellendi.", "info");
                  } else {
                    fetchOrders();
                    showToast("Sipariş listesi güncellendi.", "info");
                  }
                  setCountdown(30);
                }} 
                className={`btn-refresh ${isRefreshing || loadingReviews ? 'spinning' : ''}`}
                title="Şimdi Yenile"
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </div>
        </header>

        {/* Top Store Errors Alert Banner */}
        {storeErrors.length > 0 && (
          <div className="animate-fade-in" style={{ margin: '0 0 1.5rem 0', padding: '1rem', background: 'var(--color-danger-bg)', border: '1px solid var(--color-danger-border)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-danger)', fontWeight: 700, fontSize: '0.9rem' }}>
              <AlertCircle size={18} />
              <span>Bazı mağazalara ait veriler çekilemedi:</span>
            </div>
            <ul style={{ paddingLeft: '24px', margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {storeErrors.map((err, index) => (
                <li key={index}>
                  <strong>{err.storeName}:</strong> {err.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Status Navigation Tabs */}
        <nav className="tabs-navigation">
          <button 
            className={`tab-btn ${activeTab === 'active' ? 'active' : ''}`}
            onClick={() => setActiveTab('active')}
          >
            Aktif Siparişler
            <span className="tab-count">{activeCount}</span>
          </button>
          <button 
            className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            Geçmiş Siparişler
            <span className="tab-count">{historyCount}</span>
          </button>
          <button 
            className={`tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
            onClick={() => setActiveTab('reviews')}
          >
            Müşteri Yorumları
            <span className="tab-count" style={{ background: 'var(--color-info)' }}>{reviews.length}</span>
          </button>
          <button 
            className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            Ayarlar
            <span className="tab-count" style={{ background: 'var(--color-trendyol)' }}>{stores.length}</span>
          </button>
        </nav>

        {/* Main Content Sections */}
        {activeTab === 'settings' ? (
          /* Settings Section */
          <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem', alignItems: 'start' }}>
            
            {/* Registered Stores */}
            <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>Entegre Mağazalar</h3>
              
              {loadingStores ? (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', color: 'var(--text-secondary)' }}>
                  <RefreshCw size={16} className="spinning" /> Yükleniyor...
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {stores.map(store => (
                    <div key={store.supplierId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1rem' }}>
                      <div style={{ flex: 1, minWidth: 0, marginRight: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '160px' }} title={store.name}>{store.name}</strong>
                          {store.isDefault && (
                            <span style={{ fontSize: '0.65rem', background: 'var(--color-info-bg)', color: 'var(--color-info)', border: '1px solid var(--color-info-border)', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>VARSAYILAN</span>
                          )}
                          {!store.isActive && (
                            <span style={{ fontSize: '0.65rem', background: 'var(--color-danger-bg)', color: 'var(--color-danger)', border: '1px solid var(--color-danger-border)', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>PASİF</span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '4px', display: 'grid', gridTemplateColumns: 'auto auto', gap: '2px 12px' }}>
                          <span><strong>Satıcı ID:</strong> {store.supplierId}</span>
                          <span><strong>Mağaza ID:</strong> {store.storeId}</span>
                          <span><strong>Agent:</strong> {store.agentName ? `${store.agentName.substring(0, 8)}...` : '-'}</span>
                          <span><strong>Kullanıcı:</strong> {store.executorUser}</span>
                        </div>
                      </div>
                      
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 }}>
                        {!store.isDefault && (
                          <>
                            <button
                              className="btn-small-action"
                              style={{ 
                                background: store.isActive ? 'var(--color-success-bg)' : 'rgba(255,255,255,0.05)',
                                color: store.isActive ? 'var(--color-success)' : 'var(--text-secondary)',
                                border: '1px solid ' + (store.isActive ? 'var(--color-success-border)' : 'var(--border-color)'),
                                padding: '4px 8px',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                borderRadius: '4px',
                                cursor: 'pointer'
                              }}
                              onClick={() => handleToggleStore(store.supplierId, store.isActive)}
                            >
                              {store.isActive ? 'Aktif' : 'Pasif'}
                            </button>
                            
                            <button
                              style={{
                                background: 'var(--color-danger-bg)',
                                color: 'var(--color-danger)',
                                border: '1px solid var(--color-danger-border)',
                                padding: '4px 8px',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                borderRadius: '4px',
                                cursor: 'pointer'
                              }}
                              onClick={() => handleDeleteStore(store.supplierId)}
                            >
                              Sil
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Store Form */}
            <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>Yeni Entegrasyon Ekle</h3>
              <form onSubmit={handleAddStore} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                
                {/* Internal Store name label */}
                <div className="form-group">
                  <label>Mağaza Adı (Şube/Etiket)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Örn: Kadıköy Şubesi"
                    value={newStoreName}
                    onChange={e => setNewStoreName(e.target.value)}
                    required
                  />
                </div>

                {/* Satıcı ID & Entegrasyon Referans Kodu */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Satıcı ID (Cari ID)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Örn: 937718"
                      value={newStoreSupplierId}
                      onChange={e => setNewStoreSupplierId(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Entegrasyon Referans Kodu</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Örn: a17aa47a-32fe-49ad-..."
                      value={newStoreAgentName}
                      onChange={e => setNewStoreAgentName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* API Key & API Secret */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>API Key</label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="API Key yapıştırın (isteğe bağlı)"
                      value={newStoreApiKey}
                      onChange={e => setNewStoreApiKey(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>API Secret</label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="API Secret yapıştırın (isteğe bağlı)"
                      value={newStoreApiSecret}
                      onChange={e => setNewStoreApiSecret(e.target.value)}
                    />
                  </div>
                </div>

                {/* Token */}
                <div className="form-group">
                  <label>Token</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="Trendyol Token (API Key ve API Secret girdiğinizde otomatik oluşur)"
                    value={newStoreToken}
                    onChange={e => setNewStoreToken(e.target.value)}
                    required
                  />
                </div>

                {/* Store ID & Executor User */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Yemek Mağaza ID (Yorumlar İçin)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Örn: 276341"
                      value={newStoreStoreId}
                      onChange={e => setNewStoreStoreId(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>İşlem Yapan Kullanıcı (E-posta)</label>
                    <input
                      type="email"
                      className="form-input"
                      placeholder="entegrasyon@vefa.com"
                      value={newStoreExecutorUser}
                      onChange={e => setNewStoreExecutorUser(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-primary-action"
                  style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem' }}
                  disabled={addingStore}
                >
                  {addingStore ? 'Kaydediliyor...' : 'Entegrasyonu Kaydet'}
                </button>
              </form>
            </div>
            
          </div>
        ) : activeTab === 'reviews' ? (
          /* Reviews Section */
          loadingReviews && reviews.length === 0 ? (
            <div className="empty-state">
              <RefreshCw size={32} className="spinning empty-state-icon" />
              <h3>Yorumlar Yükleniyor...</h3>
              <p>Müşteri değerlendirmeleri Trendyol'dan çekiliyor.</p>
            </div>
          ) : (
            <div className="orders-grid">
              {reviews.length === 0 ? (
                <div className="empty-state animate-fade-in">
                  <ShoppingBag size={48} className="empty-state-icon" />
                  <h3>Yorum Bulunmuyor</h3>
                  <p>Henüz bu restoran için yapılmış bir müşteri değerlendirmesi bulunmuyor.</p>
                </div>
              ) : (
                reviews.map(review => (
                  <article key={review.reviewId} className="order-card animate-fade-in" style={{ borderLeft: '4px solid var(--color-info)' }}>
                    {/* Header */}
                    <div className="order-header">
                      <div className="order-meta">
                        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          Sipariş #{review.orderParentId || 'Bilinmiyor'}
                          {review.storeName && (
                            <span style={{ fontSize: '0.65rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--color-trendyol)', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                              📍 {review.storeName}
                            </span>
                          )}
                        </h3>
                        <span className="order-date">
                          {formatTime(review.createdDate)}
                        </span>
                      </div>
                      <span className="status-badge" style={{ background: 'var(--color-info-bg)', color: 'var(--color-info)', fontWeight: 700 }}>
                        ⭐ {review.rating.average.toFixed(1)} / 5.0
                      </span>
                    </div>

                    {/* Scores Detail */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', margin: '8px 0', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', fontSize: '0.75rem', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <div>😋 Lezzet: <strong>{review.rating.flavorScore}/5</strong></div>
                      <div>📦 Servis: <strong>{review.rating.serviceScore}/5</strong></div>
                      <div>🛵 Hız: <strong>{review.rating.deliveryScore}/5</strong></div>
                    </div>

                    {/* Products list in review */}
                    {review.products && review.products.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', margin: '8px 0' }}>
                        {review.products.map((p: any, idx: number) => (
                          <span key={idx} style={{ fontSize: '0.65rem', background: 'rgba(255,255,255,0.05)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-secondary)' }}>
                            {p.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Comment text */}
                    {review.comment && review.comment.text ? (
                      <div className="customer-note-box" style={{ margin: '12px 0 8px 0', background: 'rgba(255,140,0,0.05)', border: '1px solid rgba(255,140,0,0.1)' }}>
                        <AlertCircle size={16} style={{ color: 'var(--color-trendyol)' }} />
                        <div>
                          <strong>Müşteri Yorumu:</strong> "{review.comment.text}"
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', margin: '8px 0' }}>
                        Müşteri yazılı bir yorum bırakmadı, sadece puan verdi.
                      </div>
                    )}

                    {/* Answer section */}
                    <div style={{ marginTop: '16px', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '12px' }}>
                      {review.comment && review.comment.restaurantAnswer ? (
                        /* If answered already */
                        <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.04)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)' }}>Cevabınız:</span>
                            <span style={{ 
                              fontSize: '0.65rem', 
                              fontWeight: 700, 
                              padding: '2px 6px', 
                              borderRadius: '4px',
                              background: review.comment.restaurantAnswer.status === 'APPROVED' ? 'var(--color-success-bg)' : 'var(--color-warning-bg)',
                              color: review.comment.restaurantAnswer.status === 'APPROVED' ? 'var(--color-success)' : 'var(--color-warning)'
                            }}>
                              {review.comment.restaurantAnswer.status === 'APPROVED' ? 'ONAYLANDI' : 'ONAY BEKLİYOR'}
                            </span>
                          </div>
                          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>"{review.comment.restaurantAnswer.text}"</p>
                        </div>
                      ) : (
                        /* If no answer yet */
                        review.comment && review.comment.text ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <textarea
                              className="form-input"
                              style={{ width: '100%', minHeight: '60px', fontSize: '0.8rem', resize: 'vertical', padding: '8px', borderRadius: '6px' }}
                              placeholder="Müşteriye yanıtınızı yazın..."
                              value={replyTexts[review.reviewId] || ''}
                              onChange={(e) => setReplyTexts(prev => ({ ...prev, [review.reviewId]: e.target.value }))}
                            />
                            <button
                              className="btn-success-action"
                              style={{ width: '100%', justifyContent: 'center', padding: '6px 12px', fontSize: '0.8rem', backgroundColor: 'var(--color-trendyol)' }}
                              onClick={() => handleReplySubmit(review.reviewId, review.supplierId, review.storeId)}
                            >
                              <Check size={14} /> Cevap Gönder
                            </button>
                          </div>
                        ) : (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                            Yalnızca yazılı yorumlara cevap yazılabilir.
                          </div>
                        )
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          )
        ) : (
          /* Orders List (Active & History) */
          loading && orders.length === 0 ? (
            <div className="empty-state">
              <RefreshCw size={32} className="spinning empty-state-icon" />
              <h3>Siparişler Yükleniyor...</h3>
              <p>Trendyol sunucularıyla güvenli bağlantı kuruluyor.</p>
            </div>
          ) : (
            <div className="orders-grid">
              {filteredOrders.length === 0 ? (
                <div className="empty-state animate-fade-in">
                  <ShoppingBag size={48} className="empty-state-icon" />
                  <h3>Sipariş Bulunmuyor</h3>
                  <p>
                    {activeTab === 'active' 
                      ? 'Şu anda hazırlanan veya bekleyen aktif sipariş bulunmamaktadır.' 
                      : 'Geçmiş teslim edilen veya iptal edilen sipariş kaydı bulunmuyor.'}
                  </p>
                </div>
              ) : (
                filteredOrders.map(order => {
                  const status = order.packageStatus?.toLowerCase() || '';
                  return (
                    <article key={order.id} className={`order-card ${order.packageStatus} animate-fade-in`}>
                      {/* Header */}
                      <div className="order-header">
                        <div className="order-meta">
                          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            #{order.orderCode}
                            {(order as any).storeName && (
                              <span style={{ fontSize: '0.65rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--color-trendyol)', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                                📍 {(order as any).storeName}
                              </span>
                            )}
                            {order.testPackage && (
                              <span style={{ fontSize: '0.65rem', background: 'var(--color-danger-bg)', color: 'var(--color-danger)', padding: '2px 6px', borderRadius: '4px' }}>TEST</span>
                            )}
                          </h3>
                          <span className="order-date">
                            {formatTime(order.packageCreationDate)} • {getMinutesAgo(order.packageCreationDate)}
                          </span>
                        </div>
                        <span className={`status-badge ${status}`}>
                          {status === 'created' || status === 'awaiting' || status === 'new' || status === 'awaitingapproval' ? 'Onay Bekliyor' :
                           status === 'picking' || status === 'preparing' ? 'Hazırlanıyor' :
                           status === 'invoiced' ? 'Hazırlandı' :
                           status === 'shipped' ? 'Yolda' :
                           status === 'delivered' ? 'Teslim Edildi' :
                           status === 'cancelled' ? 'İptal Edildi' :
                           status === 'unsupplied' ? 'Tedarik Edilemedi' : order.packageStatus}
                        </span>
                      </div>

                      {/* Customer Info */}
                      <div className="customer-info">
                        <div className="customer-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <User size={16} className="text-secondary" />
                          {order.customer.firstName} {order.customer.lastName}
                        </div>
                        
                        <div className="customer-address">
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '4px' }}>
                            <MapPin size={16} style={{ marginTop: '2px', color: 'var(--color-trendyol)' }} />
                            <div>
                              <strong>{order.address.neighborhood}</strong>
                              <p style={{ marginTop: '2px' }}>
                                {order.address.address1} No:{order.address.apartmentNumber} Kat:{order.address.floor} Daire:{order.address.doorNumber}
                              </p>
                            </div>
                          </div>
                          {order.address.addressDescription && (
                            <div className="address-desc">
                              <strong>Tarif:</strong> {order.address.addressDescription}
                            </div>
                          )}
                          <div className="address-actions">
                            <button 
                              className="btn-small-action"
                              onClick={() => copyToClipboard(
                                `${order.address.neighborhood} ${order.address.address1} No:${order.address.apartmentNumber} Kat:${order.address.floor} D:${order.address.doorNumber} ${order.address.district}/${order.address.city}`, 
                                "Adres"
                              )}
                            >
                              <Copy size={12} /> Kopyala
                            </button>
                            <a 
                              href={`https://www.google.com/maps/search/?api=1&query=${order.address.latitude},${order.address.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-small-action"
                              style={{ textDecoration: 'none' }}
                            >
                              <ExternalLink size={12} /> Harita
                            </a>
                          </div>
                        </div>
                      </div>

                      {/* Customer Note */}
                      {order.customerNote && (
                        <div className="customer-note-box">
                          <AlertCircle size={16} />
                          <div>
                            <strong>Müşteri Notu:</strong> "{order.customerNote}"
                          </div>
                        </div>
                      )}

                      {/* Order Lines (Items) */}
                      <div className="items-list">
                        <span className="section-title">Sipariş İçeriği</span>
                        {order.lines.map((line, index) => (
                          <div key={index} className="item-row">
                            <div className="item-name-qty">
                              <span className="item-qty">{line.items.length}x</span>
                              <span>{line.name}</span>
                            </div>
                            <span className="item-price">₺{line.price}</span>
                          </div>
                        ))}
                      </div>

                      {/* Footer / Action panel */}
                      <div className="order-footer">
                        <div className="order-price-summary">
                          <span className="price-lbl">
                            Ödeme: {order.payment.paymentType === 'PAY_WITH_CARD' ? 'Kredi Kartı' : 'Kapıda Ödeme'}
                          </span>
                          <span className="price-val">₺{order.totalPrice}</span>
                        </div>

                        {activeTab === 'active' && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
                            {/* 1. Oluşturuldu -> Onaylandı */}
                            {(status === 'created' || status === 'awaiting' || status === 'new' || status === 'awaitingapproval') && (
                              <button 
                                className="btn-primary-action"
                                onClick={() => handleAcceptOrder(order.id, order.supplierId)}
                                style={{ width: '100%' }}
                              >
                                <Check size={16} /> Siparişi Onayla
                              </button>
                            )}

                            {/* 2. Onaylandı -> Hazırlandı */}
                            {(status === 'picking' || status === 'preparing') && (
                              <button 
                                className="btn-success-action"
                                onClick={() => handlePrepareOrder(order.id)}
                                style={{ width: '100%', backgroundColor: 'var(--color-info)' }}
                              >
                                <Receipt size={16} /> Hazırlandı Bildir
                              </button>
                            )}

                            {/* 3. Hazırlandı -> Yolda */}
                            {status === 'invoiced' && (
                              <>
                                {order.deliveryType === 'STORE' ? (
                                  <button 
                                    className="btn-primary-action"
                                    onClick={() => handleShipOrder(order.id, order.supplierId)}
                                    style={{ width: '100%' }}
                                  >
                                    <Truck size={16} /> Yola Çıkar (Kuryeye Ver)
                                  </button>
                                ) : (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-warning)', fontSize: '0.85rem', fontWeight: 600, padding: '4px 0' }}>
                                    <Clock size={16} /> Trendyol Kuryesi Bekleniyor
                                  </div>
                                )}
                              </>
                            )}

                            {/* 4. Yolda -> Tamamlandı */}
                            {status === 'shipped' && (
                              <>
                                {order.deliveryType === 'STORE' ? (
                                  <button 
                                    className="btn-success-action"
                                    onClick={() => handleDeliverOrder(order.id, order.supplierId)}
                                    style={{ width: '100%' }}
                                  >
                                    <CheckCircle2 size={16} /> Teslim Edildi İşaretle
                                  </button>
                                ) : (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-trendyol)', fontSize: '0.85rem', fontWeight: 600, padding: '4px 0' }}>
                                    <Truck size={16} /> Trendyol Kuryesi Yolda
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )
        )}
      </main>

      {/* Toast Notification HUD */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {toast.type === 'success' && <CheckCircle2 size={18} style={{ color: 'var(--color-success)' }} />}
            {toast.type === 'error' && <AlertCircle size={18} style={{ color: 'var(--color-danger)' }} />}
            {toast.type === 'info' && <Sparkles size={18} style={{ color: 'var(--color-info)' }} />}
            <span className="toast-msg">{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
