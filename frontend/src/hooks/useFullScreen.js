// Refreshing hook exports
import { useState, useEffect } from 'react';

const useFullScreen = () => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenElement, setFullscreenElement] = useState(null);

  useEffect(() => {
    const handleFullScreenChange = () => {
      const element = document.fullscreenElement || 
                     document.webkitFullscreenElement || 
                     document.mozFullScreenElement || 
                     document.msFullscreenElement;
      
      setIsFullscreen(!!element);
      setFullscreenElement(element);
    };

    document.addEventListener('fullscreenchange', handleFullScreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullScreenChange);
    document.addEventListener('mozfullscreenchange', handleFullScreenChange);
    document.addEventListener('MSFullscreenChange', handleFullScreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullScreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullScreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullScreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullScreenChange);
    };
  }, []);

  const toggleFullScreen = (element) => {
    const target = element || document.documentElement;

    if (!document.fullscreenElement && 
        !document.webkitFullscreenElement && 
        !document.mozFullScreenElement && 
        !document.msFullscreenElement) {
      
      const requestFS = target.requestFullscreen || 
                       target.webkitRequestFullscreen || 
                       target.mozRequestFullScreen || 
                       target.msRequestFullscreen;

      if (requestFS) {
        requestFS.call(target).catch((err) => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      }
    } else {
      const exitFS = document.exitFullscreen || 
                    document.webkitExitFullscreen || 
                    document.mozCancelFullScreen || 
                    document.msExitFullscreen;

      if (exitFS) {
        exitFS.call(document);
      }
    }
  };

  return { isFullscreen, fullscreenElement, toggleFullScreen };
};

// Provide both default and named exports to satisfy all potential import styles
export { useFullScreen };
export default useFullScreen;
