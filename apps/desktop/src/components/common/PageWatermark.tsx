import React from 'react';

interface PageWatermarkProps {
  className?: string;
  size?: string;
  opacity?: string;
}

export const PageWatermark: React.FC<PageWatermarkProps> = ({
  className = '',
  size = 'w-80 h-80 max-w-[50vw] max-h-[50vh]',
  opacity = 'opacity-[0.055]'
}) => {
  return (
    <div 
      className={`absolute inset-0 pointer-events-none select-none flex items-center justify-center z-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <img 
        src="/logo.png" 
        alt="Nepal Police Emblem Watermark" 
        className={`${size} ${opacity} object-contain pointer-events-none`} 
      />
    </div>
  );
};

export default PageWatermark;
