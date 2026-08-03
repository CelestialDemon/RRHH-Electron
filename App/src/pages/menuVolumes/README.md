SPA like interface (hide and show the blocks we want and select the corresponding element of the sidebar).

sidebar
|-> home--button        (shows menu--home on content)
|-> link--button        (shows menu--link on content)
|-> insertion--button   (should redirect to a new HTML)
|-> budget--button      (should redirect to a new HTML)

contents
|-> menu--home (page)
|    |-> link--card    (shows menu--link on content and selects link--button)
|    |-> insert--card  (redirects to a new HTML directly)
|    |-> budget--card  (redirects to a new HTML directly)
|
|-> menu--link (page) 
     |-> vehicle--link--card (redirects to a new HTML directly)
     |-> part--link--card (redirects to a new HTML directly)

sidebar container id: sidebarContainer
contents container id: contentContainer

Through binders, and objects like 
{
    cardId: , 
    sidebarElementId: , 
    sidebarContainerId: , 
    contentContainerId: , 
    contentId: 
}  

We will give the functionality and set 2 different callbacks, one for the sidebar elements and other for the menu elements. 

NavigationDict is and array of objects that has the control over the dynamics of the menus (cards and sidebar objects, for SPA-like content performance shows, or direct HTML redirections). Depending on what keys each navItem has, we will add one or other functionality over the element.

export const navigationInfo = [
    // sidebar element and card menu element that show a contentId and hides previous content. 
    {
        cardId: "link--card",
        sidebarElementId: "link--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        contentId: "menu--link"
    }, 
    // sidebar element that shows contentId and hiddes previous content.
    {
        sidebarElementId: "home--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        contentId: "menu--home"    
    }, 
    // card element with direct redirect to URL.
    {
        cardId: "vehicle--link--card",
        targetURL: "../vehicleLinkPage/index.html"
    }, 
    // card element with direct redirect to URL.
    {
        cardId: "part--link--card",
        targetURL: "../partLinkPage/index.html"
    }, 
    // card element with direct redirect to URL.
    {
        cardId: "insert--card",
        targetURL: "../insertPage/index.html"
    }
]; 

