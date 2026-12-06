export function mountDiningFooter(me, next) {
  const footer = document.querySelector('.dining-footer')
  if (!footer) return
  const accountLinks = me
    ? `<a href="/profile.html" data-en="Profile">Hồ sơ</a>
       <a href="/my-orders.html" data-en="My orders">Đơn của tôi</a>`
    : `<a href="/login.html${next}" data-en="Sign in">Đăng nhập</a>
       <a href="/register.html${next}" data-en="Register">Đăng ký</a>`
  footer.innerHTML = `
    <div class="dining-footer-inner">
      <a class="dining-footer-booking" href="/reservations.html" data-en="Reservation">Đặt bàn</a>
      <nav aria-label="Liên kết cuối trang" data-en-label="Footer links">
        <div>
          <a href="/home.html" data-en="Home">Trang chủ</a>
          <a href="/menu.html" data-en="Menu">Thực đơn</a>
          <a href="/home.html#visit-info" data-en="Before your visit">Trước khi đến</a>
        </div>
        <div>${accountLinks}</div>
      </nav>
      <a class="dining-footer-brand" href="/home.html">RMS</a>
    </div>`
  footer.hidden = false
}
