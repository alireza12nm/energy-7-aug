if (!customElements.get('product-form')) {
  customElements.define(
    'product-form',
    class ProductForm extends HTMLElement {
      constructor() {
        super();

        this.form = this.querySelector('form');
        this.form.querySelector('[name=id]').disabled = false;
        this.form.addEventListener('submit', this.onSubmitHandler.bind(this));
        this.cart = document.querySelector('cart-drawer');
        this.submitButton = this.querySelector('[type="submit"]');
        this.addEventListener('cartChangedScoped', this.onCartChanged.bind(this));

        if (document.querySelector('cart-drawer')) {
          this.submitButton.setAttribute('aria-haspopup', 'dialog');
        }

        this.hideErrors = this.dataset.hideErrors === 'true';
      }

      onSubmitHandler(evt) {
        
        evt.preventDefault();
        if (this.submitButton.getAttribute('aria-disabled') === 'true') return;

        this.handleErrorMessage();

        this.submitButton.setAttribute('aria-disabled', true);
        this.submitButton.classList.add('loading');
        this.querySelector('.loading__spinner').classList.remove('hidden');
        
        
        // ✅ Improved quantity validation - no forced resets
        const quantityInput = this.form.querySelector('quantity-input input');
        if (quantityInput) {
          const quantity = parseInt(quantityInput.value);
          if (isNaN(quantity) || quantity <= 0) {
            quantityInput.value = 1;
            setTimeout(() => {
              if (quantityInput) {
                quantityInput.value = 1;
              }
            }, 1600);

          }
        }
        
        const config = fetchConfig('javascript');
        config.headers['X-Requested-With'] = 'XMLHttpRequest';
        delete config.headers['Content-Type'];
        

        const formData = new FormData(this.form);
        if (this.cart) {
          formData.append(
            'sections',
            this.cart.getSectionsToRender().map((section) => section.id)
          );
          formData.append('sections_url', window.location.pathname);
          this.cart.setActiveElement(document.activeElement);
        }
        config.body = formData;

        fetch(`${routes.cart_add_url}`, config)
          .then((response) => response.json())
          .then((response) => {
            if (response.status) {
              publish(PUB_SUB_EVENTS.cartError, {
                source: 'product-form',
                productVariantId: formData.get('id'),
                errors: response.errors || response.description,
                message: response.message,
              });
              this.handleErrorMessage(response.description);

              const soldOutMessage = this.submitButton.querySelector('.sold-out-message');
              if (!soldOutMessage) return;
              this.submitButton.setAttribute('aria-disabled', true);
              this.submitButton.querySelector('span').classList.add('hidden');
              soldOutMessage.classList.remove('hidden');
              this.error = true;
              return;
            } else if (!this.cart) {
              window.location = window.routes.cart_url;
              return;
            }

            if (!this.error)
              publish(PUB_SUB_EVENTS.cartUpdate, {
                source: 'product-form',
                productVariantId: formData.get('id'),
                cartData: response,
              });

            this.error = false;

            const quickAddModal = this.closest('quick-add-modal');
            if (quickAddModal) {
              document.body.addEventListener(
                'modalClosed',
                () => {
                  setTimeout(() => {
                    this.cart.renderContents(response);
                  });
                },
                { once: true }
              );
              quickAddModal.hide(true);
            } else {
              fetch(`/?sections=cart-drawer`)
                .then((res) => res.json())
                .then((sections) => {
                  const cartDrawerHTML = sections['cart-drawer'];
                  const cartDrawerEl = document.querySelector('.drawer__inner');

                  if (cartDrawerEl && cartDrawerHTML) {
                    const newDrawer = new DOMParser()
                      .parseFromString(cartDrawerHTML, 'text/html')
                      .querySelector('#CartDrawer');

                    if (newDrawer) {
                      cartDrawerEl.innerHTML = newDrawer.innerHTML;
                    }
                  }
                });

              const sectionsToUpdate = ['cart-icon-bubble', 'cart-reminder'];
              sectionsToUpdate.forEach((id) => {
                const sectionElement = document.getElementById(id) || document.querySelector(`#${id}`);
                if (sectionElement && response.sections && response.sections[id]) {
                  sectionElement.innerHTML = this.cart.getSectionInnerHTML(response.sections[id]);
                }
              });

              const quantityInput = this.querySelector('quantity-input.quantity');
              const submitButtonWrap = this.querySelector('.product-form__submit');
              const desktopShowAtcButton = this.querySelector('.desktop-show-atc-button');
              if (desktopShowAtcButton) desktopShowAtcButton.style.display = 'none';
              const mobileShowAtcButton = this.querySelector('.mobile-show-atc-button'); 
              if (mobileShowAtcButton) mobileShowAtcButton.style.display = 'none';       
              setTimeout(() => {
                if (quantityInput) quantityInput.style.display = 'flex';
                if (submitButtonWrap) submitButtonWrap.style.display = 'none';
                if (desktopShowAtcButton) desktopShowAtcButton.style.display = 'block';
                if (mobileShowAtcButton) mobileShowAtcButton.style.display = 'block';
              }, 850);
            }
          })
          .catch((e) => {
            console.error(e);
          })
          .finally(() => {
            this.submitButton.classList.remove('loading');
            if (this.cart?.classList.contains('is-empty')) {
              this.cart.classList.remove('is-empty');
            }
            if (!this.error) {
              this.submitButton.removeAttribute('aria-disabled');
            }
            setTimeout(() => {
              this.querySelector('.loading__spinner').classList.add('hidden');
            }, 850);
          });
      }

      handleErrorMessage(errorMessage = false) {
        if (this.hideErrors) return;

        this.errorMessageWrapper =
          this.errorMessageWrapper || this.querySelector('.product-form__error-message-wrapper');
        if (!this.errorMessageWrapper) return;
        this.errorMessage = this.errorMessage || this.errorMessageWrapper.querySelector('.product-form__error-message');

        this.errorMessageWrapper.toggleAttribute('hidden', !errorMessage);

        if (errorMessage) {
          this.errorMessage.textContent = errorMessage;
        }
      }

onCartChanged(event) {
  const cartData = event.detail?.cartData;
  const variantId = this.querySelector('.product-variant-id')?.value;
  if (!variantId || !cartData) return;

  const cartItem = cartData.items.find(item => item.id == variantId);
  const quantityInput = this.querySelector('quantity-input');
  const submitWrap = this.querySelector('.product-form__submit');

  if (cartItem && quantityInput) {
    quantityInput.querySelector('input').value = cartItem.quantity;
    quantityInput.style.display = 'flex';
    if (submitWrap) submitWrap.style.display = 'none';
  } else if (quantityInput) {
    quantityInput.style.display = 'none';
    if (submitWrap) submitWrap.style.display = 'block';
  }
}



    }
  );
}
