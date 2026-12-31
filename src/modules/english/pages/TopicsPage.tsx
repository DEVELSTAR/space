import React from 'react';
import { Navigate } from 'react-router-dom';

export default function TopicsPage() {
  return <Navigate to="/english/lessons?category=grammar-foundations" replace />;
}
