export const PUBLIC_ACCESSIBILITY_CSS=`
/* Public-only overrides; leave the supplied logo and dashboard unchanged. */
#main-content .location-illustration{display:block;font-size:13px;line-height:1.5;color:#fff;margin:4px 0 8px}
#main-content .cms-banners{display:grid;gap:20px}
#main-content .cms-banners .publish-banner{margin:0;overflow-wrap:anywhere}
#main-content .hero-legal{margin:10px 0}
@media(max-width:800px){
 #main-content .card-location,#main-content .card-specs,#main-content .card-footer,#main-content .card-price small,#main-content .card-tags .tag{font-size:13px;line-height:1.6}
 #main-content form label,#main-content form legend,#main-content .hero-search label>span{font-size:14px;line-height:1.6}
 #main-content .hero-search input,#main-content .hero-search select{font-size:14px}
 #main-content .checkbox span,#main-content .auth-privacy,#main-content .filter-note,#main-content .legal.compact p{font-size:13px;line-height:1.7}
 #main-content form input:not([type=checkbox]),#main-content form select,#main-content form textarea{min-height:44px;font-size:16px}
 #main-content form button,#main-content .icon-button,#main-content .map-toggle,#main-content .pagination button{min-height:44px;min-width:44px}
 #main-content .card-footer>a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px}
 #main-content .hero-search label{padding-block:10px}
 #main-content .hero-content{padding-bottom:30px}
 #main-content .hero-note,#main-content .hero-content>small{font-size:13px;line-height:1.6}
 #main-content .hero-content>small{display:block;margin-top:10px}
 #main-content .location-card>div{padding:18px}
 #main-content .card-tags{flex-wrap:wrap;max-width:calc(100% - 58px)}
 #main-content .password-field button{width:44px}
}
`;
