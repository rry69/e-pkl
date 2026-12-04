<?php

namespace App\Http\Requests\Places;

use App\Models\Place;

class UpdatePlaceRequest extends PlaceRequest
{
    protected function ignoredPlaceId(): ?int
    {
        $place = $this->route('place');

        return $place instanceof Place ? $place->id : null;
    }
}
