import React, { useState } from 'react';
import Header from './Header';
import Sidebar from './Sidebar';

const Layout = ({ children, user }) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const toggleSidebar = () => setIsSidebarCollapsed(prev => !prev);

  const sidebarWidth = isSidebarCollapsed ? 72 : 240;
  const headerHeight = 72;

  return (
    <>
      {user && <Header toggleSidebar={toggleSidebar} user={user} />}
      {user && <Sidebar isCollapsed={isSidebarCollapsed} user={user} />}
      <main
        style={{
          marginLeft: user ? sidebarWidth : 0,
          marginTop: user ? headerHeight : 0,
          padding: '20px',
          minHeight: user ? `calc(100vh - ${headerHeight}px)` : '100vh',
          transition: 'margin-left 0.3s ease',
        }}
      >
        {children}
      </main>
    </>
  );
};

export default Layout;
