import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './index.css';
import { AuthProvider, Protected } from './auth';
import Layout from './Layout';
import { ToastProvider } from './toast';
import Login from './pages/Login';
import Home from './pages/Home';
import Stok from './pages/Stok';
import ItemDetail from './pages/ItemDetail';
import KelolaItem from './pages/KelolaItem';
import Transaksi from './pages/Transaksi';
import Ringkasan from './pages/Ringkasan';
import Pengaturan from './pages/Pengaturan';
import Analitik from './pages/Analitik';
import Asisten from './pages/Asisten';
import Bantuan from './pages/Bantuan';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<Protected><Layout /></Protected>}>
              <Route index element={<Home />} />
              <Route path="stok" element={<Stok />} />
              <Route path="stok/kelola" element={<KelolaItem />} />
              <Route path="stok/:id" element={<ItemDetail />} />
              <Route path="keuangan/transaksi" element={<Transaksi />} />
              <Route path="keuangan/ringkasan" element={<Ringkasan />} />
              <Route path="keuangan/pengaturan" element={<Protected ownerOnly><Pengaturan /></Protected>} />
              <Route path="analitik" element={<Protected ownerOnly><Analitik /></Protected>} />
              <Route path="asisten" element={<Protected ownerOnly><Asisten /></Protected>} />
              <Route path="bantuan" element={<Bantuan />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);
